// Movimientos de prueba de HOY, desde la medianoche hasta este momento, sobre los datos que ya hay (27-11-2026).
// Pensado para la madrugada: el administrador abre el gimnasio a mano a las 00:00 y desde ahí entra gente (por el
// mesón y con el teléfono), alguien no entra por plan vencido o por horario, se cobra una renovación, un pase diario y
// una cuota, pasa uno con la clave del administrador, salen algunos y se avisa por WhatsApp a los que deben.
// Usa las reglas reales (reglas.js) con un reloj simulado, así todo queda coherente y ninguna hora queda en el futuro.
// Antes guarda un respaldo en Documentos/Control de acceso - respaldos.
//   node herramientas/simular-hoy.cjs
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm'), { webcrypto } = require('crypto');

const SISTEMA = path.resolve(__dirname, '..');
const SERVIDOR = 'http://127.0.0.1:3040';
// Los respaldos van a Documentos/Control de acceso - respaldos (en el escritorio de OneDrive) si existe esa carpeta;
// en otro computador, a datos/respaldos (que no se sube a GitHub).
const DOCUMENTOS = path.join(os.homedir(), 'OneDrive', 'Desktop', 'Documentos');
const RESPALDOS = fs.existsSync(DOCUMENTOS) ? path.join(DOCUMENTOS, 'Control de acceso - respaldos') : path.join(__dirname, '..', 'datos', 'respaldos');
const dos = (n) => String(n).padStart(2, '0');

// Reloj simulado dentro de las reglas.
let ahoraSim = Date.now();
const RealDate = Date;
class FakeDate extends RealDate {
  constructor(...a) { if (a.length === 0) super(ahoraSim); else super(...a); }
  static now() { return ahoraSim; }
}
const ctx = { window: {}, localStorage: { getItem: () => null, setItem: () => {} }, console, crypto: webcrypto, Date: FakeDate, Math, JSON, Intl };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(SISTEMA, 'js', 'reglas.js'), 'utf8'), ctx);
const A = ctx.window.Acceso;

async function main() {
  const actual = await (await fetch(`${SERVIDOR}/api/estado`)).json().catch(() => null);
  if (!actual || !actual.datos) throw new Error('El servidor no está andando (node servir.cjs, puerto 3040).');
  const ahora = new RealDate();
  const fin = ahora.getHours() * 60 + ahora.getMinutes() - 1;     // hasta hace un minuto
  if (ahora.getHours() >= 6) throw new Error('Esto es para la madrugada. De día usa simular-datos.cjs (el día pesado de hoy).');
  fs.mkdirSync(RESPALDOS, { recursive: true });
  const respaldo = path.join(RESPALDOS, `respaldo-datos-antes-de-simular-hoy-${dos(ahora.getDate())}-${dos(ahora.getMonth() + 1)}-${ahora.getFullYear()}-${dos(ahora.getHours())}${dos(ahora.getMinutes())}.json`);
  fs.writeFileSync(respaldo, JSON.stringify(actual));
  console.log(`Respaldo: ${respaldo}`);

  const en = (min, seg = Math.floor(Math.random() * 50) + 5) => { const d = new RealDate(ahora); d.setHours(0, min, seg, 0); ahoraSim = d.getTime(); return min <= fin; };
  A.usar(actual.datos);
  const admin = (A.estado.usuarios.find((u) => u.rol === 'dueno') || A.estado.usuarios[0]).id;
  en(0, 2);
  A.estado.turno = { usuarioId: admin, desde: new FakeDate().toISOString() };
  const turno = (u) => { A.estado.turno = { usuarioId: u, desde: A.estado.turno.desde }; };
  const hecho = [];

  // 00:00 · El administrador abre el gimnasio a mano (hoy abre a las 07:00 por horario).
  A.abrirCerrarLocal(true, admin);
  hecho.push('00:00 abre el gimnasio a mano');

  const personas = A.estado.personas.filter((p) => !p.eliminado);
  const vigentesFull = personas.filter((p) => p.plan && (p.modalidad || 'full') === 'full' && !A.abiertaDe(p.id) && A.evaluarEntrada(p.id).tipo === 'ok').sort(() => Math.random() - 0.5);
  const vencidos = personas.filter((p) => p.plan && A.vigencia(p).estado === 'vencido').sort(() => Math.random() - 0.5);
  const diurnos = personas.filter((p) => p.plan && p.modalidad === 'diurno' && A.vigencia(p).estado === 'vigente');
  const visitantes = personas.filter((p) => !p.plan && !A.abiertaDe(p.id));
  const entrar = (p, extra = {}, telefono = false) => {
    if (telefono) turno('telefono');
    const r = A.registrarEntrada(p.id, extra);
    if (telefono) r.estadia.via = 'telefono';
    turno(admin);
    return r;
  };
  const nombre = (p) => p.nombre.split(' ').slice(0, 2).join(' ');
  const hhmm = () => { const d = new FakeDate(); return `${dos(d.getHours())}:${dos(d.getMinutes())}`; };

  // Entradas a lo largo de la media hora (algunas con el teléfono).
  const minutos = [1, 2, 3, 4, 6, 7, 9, 10, 12, 14, 16, 18, 21, 23];
  const dentro = [];
  minutos.forEach((m, i) => {
    const p = vigentesFull[i];
    if (!p || !en(m)) return;
    if (A.evaluarEntrada(p.id).tipo !== 'ok') return;
    entrar(p, {}, i % 3 === 1);
    dentro.push({ p, m });
    hecho.push(`${hhmm()} entra ${nombre(p)}${i % 3 === 1 ? ' (con su teléfono)' : ''}`);
  });
  // 00:05 · Llega alguien con el plan vencido y no entra.
  if (vencidos[0] && en(5)) { A.rechazar(vencidos[0].id, 'Plan vencido', 'Va a renovar mañana'); hecho.push(`${hhmm()} no entra ${nombre(vencidos[0])} (plan vencido)`); }
  // 00:08 · Otro con el plan vencido renueva en efectivo y entra.
  if (vencidos[1] && en(8)) {
    const p = vencidos[1], mod = p.modalidad || 'full', precio = A.precioDe(p.plan, mod);
    try {
      A.registrarPago(p.id, p.plan, precio, 'Efectivo', { modalidad: mod, requisito: true, recibido: Math.ceil(precio / 10000) * 10000 });
      if (A.evaluarEntrada(p.id).tipo === 'ok') entrar(p);
      hecho.push(`${hhmm()} renueva y entra ${nombre(p)}`);
    } catch (e) { hecho.push(`(no se pudo renovar a ${nombre(p)}: ${e.message})`); }
  }
  // 00:11 · Un socio Diurno llega fuera de su horario.
  if (diurnos[0] && en(11)) { A.rechazar(diurnos[0].id, 'Fuera de su horario', `Plan Diurno · llegó a las ${hhmm()}`); hecho.push(`${hhmm()} no entra ${nombre(diurnos[0])} (Diurno, fuera de horario)`); }
  // 00:13 · Alguien paga el pase diario con débito y entra.
  if (visitantes[0] && en(13)) {
    try { A.registrarPago(visitantes[0].id, 'pase', A.precioDe('pase', 'full'), 'Débito', { modalidad: 'full' }); entrar(visitantes[0]); hecho.push(`${hhmm()} paga pase diario y entra ${nombre(visitantes[0])}`); }
    catch (e) { hecho.push(`(pase diario: ${e.message})`); }
  }
  // 00:15 · Se cobra una cuota del anual que está pendiente.
  const cuota = personas.flatMap((p) => A.cuotasPendientes(p))[0];
  if (cuota && en(15)) { try { A.registrarCuota(cuota.pago.id, 'Transferencia'); hecho.push(`${hhmm()} se cobra la cuota ${cuota.cuota} de ${cuota.de}`); } catch (e) { hecho.push(`(cuota: ${e.message})`); } }
  // 00:17 · Pasa uno con el plan vencido, con la clave del administrador.
  if (vencidos[2] && en(17)) { entrar(vencidos[2], { permiso: 'Plan vencido · paga mañana', autorizo: admin }); hecho.push(`${hhmm()} pasa con permiso ${nombre(vencidos[2])}`); }
  // 00:19 en adelante · Salen los primeros que llegaron.
  [19, 22, 24].forEach((m, k) => {
    const x = dentro[k];
    if (!x || !en(m) || m - x.m < 8 || !A.abiertaDe(x.p.id)) return;
    A.registrarSalida(x.p.id);
    hecho.push(`${hhmm()} sale ${nombre(x.p)}`);
  });
  // 00:20 · Avisos por WhatsApp a tres que deben.
  if (en(20)) vencidos.slice(3, 6).forEach((p, k) => { en(20 + k, 10); A.registrarAviso(p.id); hecho.push(`${hhmm()} aviso por WhatsApp a ${nombre(p)}`); });

  ahoraSim = RealDate.now();
  A.estado.turno = null;
  const r = await fetch(`${SERVIDOR}/api/estado`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: actual.version, datos: A.estado }) });
  if (!r.ok) throw new Error(`El servidor no aceptó los datos (${r.status}). Vuelve a intentarlo.`);
  console.log(hecho.join('\n'));
  console.log(`\nListo: ${A.dentro()} personas dentro ahora. Los equipos abiertos lo ven en unos segundos.`);
}

main().catch((e) => { console.error(`No se pudo: ${e.message}`); process.exitCode = 1; });
