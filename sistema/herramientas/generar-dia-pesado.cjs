// Datos de prueba de un gimnasio con mucho movimiento: ~72 socios, visitas con pase diario, 4 meses de pagos y
// 5 semanas de visitas, y hoy un día muy pesado (aforo lleno en la tarde, rechazos, pases, cuotas, permisos…).
// Usa las reglas reales (reglas.js) con un reloj simulado, así todo queda coherente: vigencias, cuotas, caja, etc.
// Uso, desde la carpeta del proyecto: node herramientas/generar-dia-pesado.cjs . dia-pesado.json
// Después, en Ajustes → «Cargar respaldo», se elige dia-pesado.json (reemplaza todos los datos: descarga un respaldo antes).
// El día pesado es el día en que se corre, hasta la hora en que se corre (un domingo el local está cerrado).
// Con un tercer argumento (fecha y hora, ej. 2026-11-26T23:31) el día pesado termina ahí; si es después del cierre,
// ese día queda cerrado como los anteriores (salidas marcadas y caja cerrada). Lo usa simular-datos.cjs de madrugada.
const fs = require('fs'), path = require('path'), vm = require('vm'), { webcrypto } = require('crypto');
const [, , dir, salida, hastaArg] = process.argv;

// ---------- Reloj simulado dentro de las reglas ----------
let ahoraSim = Date.now();
const RealDate = Date;
class FakeDate extends RealDate {
  constructor(...a) { if (a.length === 0) super(ahoraSim); else super(...a); }
  static now() { return ahoraSim; }
}
const ctx = { window: {}, localStorage: { getItem: () => null, setItem: () => {} }, console, crypto: webcrypto, Date: FakeDate, Math, JSON, Intl };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(dir, 'js', 'reglas.js'), 'utf8'), ctx);
const A = ctx.window.Acceso, U = A.util;

// ---------- Azar con semilla (siempre el mismo ejemplo) ----------
let semilla = 20261125;
const azar = () => { semilla |= 0; semilla = semilla + 0x6D2B79F5 | 0; let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const entre = (a, b) => a + Math.floor(azar() * (b - a + 1));
const uno = lista => lista[Math.floor(azar() * lista.length)];
const pesado = pares => { const total = pares.reduce((s, x) => s + x[1], 0); let r = azar() * total; for (const [v, w] of pares) { r -= w; if (r <= 0) return v; } return pares[0][0]; };

// ---------- Fechas ----------
const FIN = hastaArg ? new RealDate(hastaArg) : new RealDate(RealDate.now() - 60000);   // hoy, hasta hace un minuto
const HOY = U.fechaISO(FIN);
const minHoy = FIN.getHours() * 60 + FIN.getMinutes();
const fecha = (dia, min) => { const [y, m, d] = dia.split('-').map(Number); return new RealDate(y, m - 1, d, Math.floor(min / 60), min % 60, entre(0, 59)); };
const poner = (dia, min) => { ahoraSim = fecha(dia, min).getTime(); };
const aMin = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const hhmm = min => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

// ---------- Estado inicial ----------
poner(U.sumarDias(HOY, -125), 9 * 60);
A.usar({
  version: 1, creado: new FakeDate().toISOString(), ajustes: Object.assign({ aforo: 25, horasAviso: 3 }, A.ajustesAdvance()),
  usuarios: [{ id: 'u-demo', nombre: 'Demo', usuario: 'demo', rol: 'dueno', pin: '1234' }],
  personas: [], pagos: [], estadias: [], eventos: [], turno: { usuarioId: 'u-demo', desde: new FakeDate().toISOString() },
  telefonos: [], vinculos: [], cajas: [], avisos: [],
});
const turno = u => { A.estado.turno = { usuarioId: u, desde: new FakeDate().toISOString() }; };

// ---------- Personas ----------
const NOMBRES = ['Valentina', 'Matías', 'Catalina', 'Benjamín', 'Josefa', 'Tomás', 'Antonia', 'Joaquín', 'Florencia', 'Vicente', 'Isidora', 'Agustín',
  'Martina', 'Lucas', 'Emilia', 'Maximiliano', 'Sofía', 'Cristóbal', 'Javiera', 'Diego', 'Fernanda', 'Sebastián', 'Constanza', 'Felipe', 'Camila',
  'Ignacio', 'Paula', 'Nicolás', 'Daniela', 'Rodrigo', 'Francisca', 'José', 'Trinidad', 'Gabriel', 'Amanda', 'Alonso', 'Renata', 'Martín', 'Agustina',
  'Bastián', 'Isabella', 'Gaspar', 'Magdalena', 'Carlos', 'María José', 'Juan Pablo', 'Rocío', 'Andrés', 'Carolina', 'Pablo', 'Valeria', 'Esteban',
  'Bárbara', 'Cristian', 'Macarena', 'Claudio', 'Pilar', 'Mauricio', 'Javier', 'Antonella', 'Simón', 'Elisa', 'Raúl', 'Monserrat', 'Felipe', 'Ana'];
const MAYORES = ['Héctor', 'Gloria', 'Patricio', 'Rosa', 'Jorge', 'Luis'];
const APELLIDOS = ['Muñoz', 'González', 'Díaz', 'Pérez', 'Morales', 'Herrera', 'Reyes', 'Torres', 'Castillo', 'Araya', 'Sepúlveda', 'Contreras',
  'Espinoza', 'Valenzuela', 'Gutiérrez', 'Romero', 'Navarro', 'Vargas', 'Campos', 'Carrasco', 'Alarcón', 'Fuentes', 'Jara', 'Rivera', 'Pizarro',
  'Bustos', 'Ortega', 'Vidal', 'Garrido', 'Salinas', 'Soto', 'Rojas', 'Silva', 'Castro', 'Vega', 'Lagos', 'Pinto', 'Mora', 'Núñez', 'Ríos', 'Leiva',
  'Tapia', 'Bravo', 'Paredes', 'Salas', 'Ortiz', 'Medina', 'Figueroa', 'Molina', 'Riquelme', 'Cáceres', 'Olivares', 'Sandoval', 'Henríquez',
  'Saavedra', 'Toledo', 'Cortés', 'Peña', 'Fierro', 'Gallardo'];
const usados = new Set();
const nombreNuevo = lista => { let n; do n = `${uno(lista)} ${uno(APELLIDOS)} ${uno(APELLIDOS)}`; while (usados.has(n) || n.split(' ').slice(-2)[0] === n.split(' ').slice(-1)[0]); usados.add(n); return n; };
const rutsUsados = new Set();
const rutNuevo = (min, max) => { let c; do c = String(entre(min, max)); while (rutsUsados.has(c)); rutsUsados.add(c); return U.formatoRut(c + U.dvRut(c)); };
const telefono = () => `+56 9 ${entre(3000, 9999)} ${entre(1000, 9999)}`;
const CONTACTOS = ['Patricia Soto', 'Jorge Rojas', 'María Fuentes', 'Luis Silva', 'Carmen Castro', 'Pedro Vega', 'Rosa Lagos', 'Hugo Pinto', 'Ana Medina', 'Raúl Tapia'];

// Perfil de cada socio: plan, modalidad, cuándo viene, si se liga el teléfono, si deja de pagar.
const socios = [];
const PLANES = [['mensual', 52], ['trimestral', 14], ['semestral', 8], ['anual', 7], ['escolar', 5], ['universitario', 7], ['universitario-semestral', 3], ['advance-60', 4]];
for (let i = 0; i < 72; i++) {
  const plan = pesado(PLANES);
  let mod = azar() < 0.3 ? 'diurno' : 'full';
  if (plan === 'escolar') mod = 'diurno';
  if (plan === 'universitario-semestral') mod = 'full';
  const mayor = plan === 'advance-60';
  const momento = mod === 'diurno' ? pesado([['mediodia', 4], ['tarde', 6]]) : pesado([['manana', 3], ['mediodia', 2], ['tarde', 5], ['noche', 3]]);
  socios.push({
    nombre: nombreNuevo(mayor ? MAYORES : NOMBRES), rut: mayor ? rutNuevo(4000000, 7500000) : plan === 'escolar' ? rutNuevo(22500000, 24500000) : rutNuevo(9000000, 21999999),
    plan, mod, momento, ganas: 0.32 + azar() * 0.3, telefono: azar() < 0.32, abandona: azar() < 0.13,
    creadoDia: i < 52 ? U.sumarDias(HOY, -entre(130, 400)) : U.sumarDias(HOY, -entre(1, 118)),
  });
}
// Tres anuales recientes en 3 cuotas: uno al día, uno con la cuota 2 atrasada y otro al que le vence pronto.
[[38, false], [33, true], [27, false]].forEach(([hace, noPaga]) => socios.push({
  nombre: nombreNuevo(NOMBRES), rut: rutNuevo(9000000, 21999999), plan: 'anual', mod: 'full', momento: 'tarde', ganas: 0.5, telefono: false,
  abandona: false, creadoDia: U.sumarDias(HOY, -hace), cuotas: 3, noPagaCuota: noPaga,
}));
// Visitas con pase diario (sin plan)
const visitas = Array.from({ length: 14 }, (_, i) => ({ nombre: nombreNuevo(NOMBRES), rut: rutNuevo(9000000, 21999999), dias: new Set(), hoy: i < 9 }));
visitas.forEach(v => { const n = entre(1, 4); for (let k = 0; k < n; k++) v.dias.add(U.sumarDias(HOY, -entre(1, 34))); if (v.hoy) v.dias.add(HOY); });

// ---------- Cobrar ----------
const MEDIOS = [['Débito', 40], ['Efectivo', 25], ['Transferencia', 20], ['Crédito', 15]];
function cobrar(p, planId, mod, { primero, medio, cuotasFijas } = {}) {
  const pl = A.plan(planId), precio = A.precioDe(planId, mod);
  let total = precio, motivo = '', beneficio = null;
  if (primero && pl && !pl.especial) {
    if (azar() < 0.14) { beneficio = 'preinscripcion'; total = precio - Math.round(A.precioDe('mensual', mod) * 0.2); motivo = 'Pre-inscripción · 20% del primer mes'; }
    else if (azar() < 0.09) { beneficio = 'duo'; total = precio - Math.round(precio * 0.1); motivo = 'Plan Dúo / familiar · 10%'; }
  }
  if (!motivo && pl && !pl.especial && azar() < 0.04) { total = Math.round(precio * 0.85 / 100) * 100; motivo = 'Convenio empresa'; }
  const examen = !!(primero && pl && (pl.examenObligatorio || azar() < 0.55));
  const cuotas = cuotasFijas || (planId === 'anual' && azar() < 0.65 ? (azar() < 0.55 ? 3 : 2) : 1);
  medio = medio || pesado(MEDIOS);
  const hoyCobra = (cuotas > 1 ? Math.round(total / cuotas) : total) + (examen ? A.precioExamen(planId, beneficio) : 0);
  const recibido = medio === 'Efectivo' && azar() < 0.7 ? Math.ceil(hoyCobra / 5000) * 5000 + (azar() < 0.25 ? 5000 : 0) : null;
  return A.registrarPago(p.id, planId, total, medio, { modalidad: mod, motivo, beneficio, examen, requisito: !!(pl && pl.requisito), cuotas, recibido });
}
const pagarPase = (p, mod) => { const precio = A.precioDe('pase', mod), medio = pesado([['Efectivo', 45], ['Débito', 40], ['Transferencia', 15]]);
  return A.registrarPago(p.id, 'pase', precio, medio, { modalidad: mod, recibido: medio === 'Efectivo' && azar() < 0.6 ? Math.ceil(precio / 5000) * 5000 : null }); };

// Inscribir a un socio (con su primer pago) a cierta hora de un día.
function inscribirSocio(s, dia, min) {
  poner(dia, min);
  const p = A.inscribir({ tipo: 'socio', nombre: s.nombre, rut: s.rut, telefono: telefono(), emergenciaNombre: uno(CONTACTOS), emergenciaTelefono: telefono() });
  s.id = p.id;
  if (s.creadoDia < U.sumarDias(HOY, -125)) p.creado = fecha(s.creadoDia, 600).toISOString();
  cobrar(p, s.plan, s.mod, { primero: true, cuotasFijas: s.cuotas });
  if (s.telefono) { const v = A.crearVinculo(p.id); A.ligarTelefono(v.codigo); }
  return p;
}

// ---------- Fase 1: los meses de antes (solo pagos y renovaciones) ----------
const INICIO = U.sumarDias(HOY, -125), VISITAS_DESDE = U.sumarDias(HOY, -35);
for (let dia = INICIO; dia < VISITAS_DESDE; dia = U.sumarDias(dia, 1)) {
  if (!A.horarioLocal(fecha(dia, 720))) continue;            // domingo cerrado
  socios.filter(s => !s.id && (s.creadoDia <= dia)).forEach(s => inscribirSocio(s, dia, entre(600, 1140)));
  socios.filter(s => s.id).forEach(s => {
    const p = A.persona(s.id);
    if (p.vigenteHasta >= dia || s.dejo) return;
    if (s.abandona && azar() < 0.5) { s.dejo = true; return; }
    if (azar() < 0.55) { poner(dia, entre(600, 1150)); cobrar(p, s.plan, s.mod); }
  });
  // Cuotas del anual que vencen: casi todas se pagan a tiempo.
  socios.filter(s => s.id && !s.noPagaCuota).forEach(s => A.cuotasPendientes(A.persona(s.id)).filter(c => c.vence <= dia).forEach(c => { if (azar() < 0.8) { poner(dia, entre(620, 1100)); A.registrarCuota(c.pago.id, pesado(MEDIOS)); } }));
}

// ---------- Fase 2: las últimas 5 semanas, con visitas ----------
const MOMENTOS = { manana: [420, 570], mediodia: [700, 870], tarde: [1050, 1230], noche: [1230, 1335] };
const dentroVia = {};
// Hoy, un día pesado: llegadas repartidas como en un gimnasio lleno, con la punta entre las 18:00 y las 20:00.
const HORAS_HOY = [[[420, 540], 13], [[540, 690], 6], [[690, 840], 12], [[840, 1020], 9], [[1020, 1080], 9], [[1080, 1200], 34], [[1200, 1260], 9], [[1260, 1335], 8]];
function llegadaDe(s, dia, esHoy, sabado) {
  if (esHoy) {
    let [a, b] = pesado(HORAS_HOY.map(([r, w]) => [r, w]));
    if (s.mod === 'diurno' && azar() > 0.08) { a = Math.max(a, 600); b = Math.min(b, 1195); if (a >= b) { a = 1080; b = 1190; } }
    return entre(a, b);
  }
  let momento = s.momento;
  let [a, b] = MOMENTOS[momento];
  if (sabado) { a = Math.max(a, 500); b = Math.min(b, 1170); if (a >= b) { a = 600; b = 1100; } }
  if (s.mod === 'diurno' && azar() > 0.07) { a = Math.max(a, 600); b = Math.min(b, 1170); if (a >= b) { a = 620; b = 1140; } }
  return entre(a, b);
}
let diaSinCerrar = U.sumarDias(HOY, -1);
const quedaAbierto = new Set();
for (let dia = VISITAS_DESDE; dia <= HOY; dia = U.sumarDias(dia, 1)) {
  const hor = A.horarioLocal(fecha(dia, 720));
  if (!hor) continue;
  const esHoy = dia === HOY, sabado = fecha(dia, 720).getDay() === 6;
  const abre = aMin(hor[0]), cierra = aMin(hor[1]), corte = esHoy ? minHoy : cierra;
  const cola = [];
  // Socios nuevos de este período: vienen el día que se inscriben.
  socios.filter(s => !s.id && s.creadoDia <= dia).forEach(s => cola.push({ t: entre(Math.max(abre + 30, 600), Math.min(cierra - 90, 1200)), tipo: 'nuevo', s }));
  socios.filter(s => s.id).forEach(s => {
    const p = A.persona(s.id);
    if (!p || p.eliminado) return;
    const prob = s.dejo ? (esHoy ? 0.5 : 0.04) : (esHoy ? 0.97 : sabado ? s.ganas * 0.7 : s.ganas);
    if (azar() < prob) cola.push({ t: llegadaDe(s, dia, esHoy, sabado), tipo: 'llega', s });
    if (esHoy && !s.dejo && azar() < 0.07) cola.push({ t: entre(1180, 1320), tipo: 'llega', s, segunda: true });
  });
  visitas.filter(v => v.dias.has(dia)).forEach(v => cola.push({ t: esHoy ? entre(1000, Math.max(1010, minHoy - 20)) : entre(600, 1260), tipo: 'visita', v }));
  if (esHoy) {
    // Hoy: cuatro se quedan más de 3 horas, uno pasa con la clave del dueño, una entrada se deshace, un pago se cobra dos veces.
    cola.forEach(x => { if (x.tipo === 'llega' && x.t >= 1060 && x.t <= 1110 && !x.largo && cola.filter(y => y.largo).length < 4) x.largo = true; });
    const vencido = socios.find(s => s.dejo && s.id && A.vigencia(A.persona(s.id)).estado === 'vencido');
    if (vencido) cola.push({ t: 1145, tipo: 'permiso', s: vencido });
    cola.push({ t: 1118, tipo: 'deshacer' });
    cola.push({ t: 735, tipo: 'doble' });
  }
  cola.sort((a, b) => a.t - b.t);
  const salidas = [];
  const sacar = (hasta) => {
    salidas.sort((a, b) => a.t - b.t);
    while (salidas.length && salidas[0].t <= hasta) {
      const x = salidas.shift(), p = A.persona(x.id);
      if (!A.abiertaDe(x.id)) continue;
      poner(dia, x.t);
      if (dentroVia[x.id] === 'telefono') turno('telefono');
      A.registrarSalida(x.id);
      turno('u-demo');
    }
  };
  const entrar = (p, s, t, extra = {}) => {
    const viaTel = s && s.telefono && azar() < 0.6;
    if (viaTel) turno('telefono');
    const r = A.registrarEntrada(p.id, extra);
    if (viaTel) { r.estadia.via = 'telefono'; }
    turno('u-demo');
    dentroVia[p.id] = viaTel ? 'telefono' : 'meson';
    const dura = extra.largo ? entre(195, 250) : esHoy && t >= 1050 && t <= 1200 ? entre(75, 125) : entre(45, 115);
    if (!(azar() < 0.03 && !esHoy)) salidas.push({ t: t + dura, id: p.id });   // 3 %: se va sin marcar
  };
  for (let i = 0; i < cola.length; i++) {
    const x = cola[i];
    if (x.t > corte) break;
    sacar(x.t);
    poner(dia, x.t);
    if (x.tipo === 'nuevo') { const p = inscribirSocio(x.s, dia, x.t); if (A.evaluarEntrada(p.id).tipo === 'ok') entrar(p, x.s, x.t); continue; }
    if (x.tipo === 'visita') {
      const v = x.v;
      let p = v.id && A.persona(v.id);
      if (!p) { p = A.inscribir({ tipo: 'pase', nombre: v.nombre, rut: v.rut, telefono: telefono() }); v.id = p.id; }
      const mod = A.dentroDeHorario('diurno') && azar() < 0.6 ? 'diurno' : 'full';
      const ev = A.evaluarEntrada(p.id);
      if (ev.tipo === 'aforo') { A.rechazar(p.id, 'Aforo completo', 'Venía con pase diario'); continue; }
      if (ev.tipo === 'sin-plan') pagarPase(p, mod);
      if (A.evaluarEntrada(p.id).tipo === 'ok') entrar(p, null, x.t);
      continue;
    }
    if (x.tipo === 'permiso') { const p = A.persona(x.s.id); if (!A.abiertaDe(p.id)) { entrar(p, x.s, x.t, { permiso: 'Plan vencido', autorizo: 'u-demo' }); } continue; }
    if (x.tipo === 'deshacer') {
      const s = socios.find(y => y.id && !y.dejo && !A.abiertaDe(y.id) && A.evaluarEntrada(y.id).tipo === 'ok');
      if (s) { const r = A.registrarEntrada(s.id, {}); A.deshacerEntrada(r.estadia.id, null); A.rechazar(s.id, 'No es la persona de la foto', 'Usó el QR de otra persona'); }
      continue;
    }
    if (x.tipo === 'doble') {
      const s = socios.find(y => y.id && !y.dejo && y.plan === 'mensual' && A.vigencia(A.persona(y.id)).quedan <= 6);
      if (s) { const p = A.persona(s.id); cobrar(p, s.plan, s.mod, { medio: 'Débito' }); poner(dia, x.t + 2); const dup = cobrar(p, s.plan, s.mod, { medio: 'Débito' }); poner(dia, x.t + 9); A.anularPago(dup.id, 'Se cobró dos veces'); }
      continue;
    }
    const s = x.s, p = A.persona(s.id);
    if (!p || p.eliminado || A.abiertaDe(p.id)) continue;
    // Renovar si vence en 2 días o menos (a veces), pagar la cuota que venció, anotar un control médico.
    const vig = A.vigencia(p);
    if (!s.dejo && vig.estado === 'vigente' && vig.quedan <= 2 && azar() < 0.3) cobrar(p, s.plan, s.mod);
    if (!s.noPagaCuota) A.cuotasPendientes(p).filter(c => c.vence <= dia).forEach(c => { if (azar() < 0.75) A.registrarCuota(c.pago.id, pesado(MEDIOS)); });
    const cm = A.controlesDe(p);
    if (cm && cm.hechos < cm.incluidos && (!cm.fecha || cm.fecha <= dia) && azar() < 0.08) A.registrarControl(p.id);
    let ev = A.evaluarEntrada(p.id);
    if (ev.tipo === 'vencido') {
      if (s.dejo || (s.abandona && azar() < 0.4)) { s.dejo = true; A.rechazar(p.id, 'Plan vencido', azar() < 0.5 ? 'Va a pagar la próxima semana' : ''); continue; }
      cobrar(p, s.plan, s.mod); ev = A.evaluarEntrada(p.id);
    }
    if (ev.tipo === 'horario') {
      if (A.dentroDeHorario('full') && azar() < 0.5) { pagarPase(p, 'full'); ev = A.evaluarEntrada(p.id); }
      else { A.rechazar(p.id, 'Fuera de su horario', `Plan ${A.nombreModalidad(ev.modalidad)} · llegó a las ${hhmm(x.t)}`); continue; }
    }
    if (ev.tipo === 'aforo') {
      if (azar() < 0.55 && !x.reintento) { cola.splice(i + 1, 0, Object.assign({}, x, { t: x.t + entre(10, 25), reintento: true })); cola.sort((a, b) => a.t - b.t); }
      else A.rechazar(p.id, 'Aforo completo', x.reintento ? 'Esperó y siguió lleno' : '');
      continue;
    }
    if (ev.tipo === 'congelado' || ev.tipo === 'duplicado') continue;
    if (ev.tipo === 'ok') entrar(p, s, x.t, { largo: x.largo });
  }
  if (esHoy && corte < cierra) break;
  // Cierre del día: lo que sigue abierto queda «cerrada al cierre» (ayer, uno se queda abierto sin salida).
  sacar(cierra - 1);
  poner(dia, cierra);
  const abiertas = A.abiertas();
  if (dia === diaSinCerrar && abiertas.length) {
    const queda = abiertas[0];
    quedaAbierto.add(queda.id);
    abiertas.slice(1).forEach(e => { e.salida = new FakeDate().toISOString(); e.fin = 'cierre'; e.salidaPor = 'u-demo'; });
    A.estado.eventos.push({ id: 'ev' + dia, tipo: 'cierre', cuando: new FakeDate().toISOString(), usuarioId: 'u-demo', texto: `Cierre del local · ${abiertas.length - 1} estadías cerradas por recepción` });
  } else if (abiertas.length) A.cerrarLocal();
  // Caja: casi siempre cuadra; a veces falta o sobra un poco.
  const r = A.resumenCaja(dia), ef = r.porMedio.Efectivo.monto;
  const dif = ef >= 5000 && azar() < 0.15 ? uno([-2000, -1000, -500, 1000]) : 0;
  A.cerrarCaja(dia, ef + dif, dif ? (dif < 0 ? 'Faltó dinero en el vuelto' : 'Sobró: un pago sin registrar') : '');
  // Dos socios se van del gimnasio hace unas semanas.
  if (dia === U.sumarDias(HOY, -12)) socios.filter(s => s.id && s.dejo && !A.abiertaDe(s.id)).slice(0, 2).forEach(s => { s.eliminado = true; A.eliminarPersona(s.id, 'Se cambió de gimnasio', 'u-demo'); });
  // Ayer: dos visitas cargadas desde la planilla (se cortó la luz en la mañana).
  if (dia === U.sumarDias(HOY, -1)) {
    socios.filter(s => s.id && !s.dejo && !s.eliminado).slice(5, 7).forEach((s, k) => { poner(dia, cierra - 5); A.cargarDespues(s.id, fecha(dia, 440 + k * 20).toISOString(), fecha(dia, 520 + k * 20).toISOString()); });
  }
}

// ---------- Hoy, a mano ----------
// Un anual congelado desde hace unos días; avisos por WhatsApp a los que vencen; dos correcciones de hora.
poner(HOY, Math.min(minHoy - 30, 700));
const anual = socios.find(s => s.id && s.plan === 'anual' && !s.dejo && A.puedeCongelar(A.persona(s.id)) && !A.abiertaDe(s.id));
if (anual) { const p = A.persona(anual.id); ahoraSim = fecha(U.sumarDias(HOY, -6), 660).getTime(); A.congelar(p.id, U.sumarDias(HOY, -6), 20); }
poner(HOY, Math.min(minHoy - 60, 690));
socios.filter(s => s.id && !s.eliminado).map(s => A.persona(s.id)).filter(p => { const v = A.vigencia(p); return v.estado === 'vencido' || (v.estado === 'vigente' && v.quedan <= 3); })
  .slice(0, 9).forEach((p, k) => { poner(HOY, 660 + k * 4); A.registrarAviso(p.id); });
const deHoy = A.estado.estadias.filter(e => !e.anulada && e.fin === 'normal' && U.fechaISO(new FakeDate(e.entrada)) === HOY);
deHoy.slice(3, 5).forEach(e => { poner(HOY, minHoy - 15); A.corregirEstadia(e.id, new RealDate(new RealDate(e.entrada).getTime() - 6 * 60000).toISOString(), e.salida, 'Marcó tarde: llegó antes'); });

// ---------- Guardar ----------
ahoraSim = FIN.getTime();
A.estado.turno = null;
A.estado.vinculos = [];
const est = A.estado;
const hoyDe = iso => U.fechaISO(new RealDate(iso)) === HOY;
const vig = est.personas.filter(p => p.plan && !p.eliminado).map(p => A.vigencia(p));
const resumen = {
  socios: est.personas.filter(p => p.plan && !p.eliminado).length, visitas: est.personas.filter(p => !p.plan && !p.eliminado).length, eliminados: est.personas.filter(p => p.eliminado).length,
  vigentes: vig.filter(v => v.estado === 'vigente').length, porVencer: vig.filter(v => v.estado === 'vigente' && v.quedan <= 5).length, vencidos: vig.filter(v => v.estado === 'vencido').length,
  diurno: est.personas.filter(p => p.plan && p.modalidad === 'diurno').length,
  hoy: { entradas: est.estadias.filter(e => !e.anulada && hoyDe(e.entrada)).length, dentro: A.abiertas().length, masDe3h: A.abiertas().filter(e => RealDate.now() - new RealDate(e.entrada) > 3 * 3600000).length,
    porTelefono: est.estadias.filter(e => hoyDe(e.entrada) && e.via === 'telefono').length,
    rechazos: est.eventos.filter(e => e.tipo === 'rechazo' && hoyDe(e.cuando)).map(e => e.texto.split(' · ')[0]).reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {}),
    pagos: est.pagos.filter(x => hoyDe(x.cuando) && !x.anulado).length, cobrado: est.pagos.filter(x => hoyDe(x.cuando) && !x.anulado).reduce((s, x) => s + x.monto, 0),
    porHora: A.resumenDia(HOY).porHora },
  totales: { pagos: est.pagos.length, estadias: est.estadias.length, eventos: est.eventos.length, cajas: est.cajas.length, telefonos: est.telefonos.filter(t => t.activo).length, cuotasPendientes: est.personas.reduce((s, p) => s + A.cuotasPendientes(p).length, 0) },
  peso: Math.round(JSON.stringify(est).length / 1024) + ' KB',
};
fs.writeFileSync(salida, JSON.stringify(est));
console.log(JSON.stringify(resumen, null, 1));
