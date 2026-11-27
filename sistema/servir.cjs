// Servidor de la maqueta: node servir.cjs
// Guarda los datos de todos los equipos (recepción, pantalla de la puerta y teléfonos de los socios)
// en datos/estado.json y escucha en el wifi del local para que los teléfonos puedan marcar.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const vm = require('vm');

const raiz = __dirname;
const puerto = Number(process.env.PORT) || 3040;
const dirDatos = path.join(raiz, 'datos');
fs.mkdirSync(dirDatos, { recursive: true });
const archivo = path.join(dirDatos, 'estado.json');

let version = 0;
let datos = null;
try { const j = JSON.parse(fs.readFileSync(archivo, 'utf8')); version = j.version || 1; datos = j.datos || null; } catch (_) { /* primera vez */ }

const archivoSecreto = path.join(dirDatos, 'secreto.txt');
let secreto;
try { secreto = fs.readFileSync(archivoSecreto, 'utf8').trim(); } catch (_) { secreto = crypto.randomBytes(24).toString('hex'); fs.writeFileSync(archivoSecreto, secreto); }

// Escritura segura: primero a un archivo aparte y después se reemplaza, para que un corte de luz no lo deje a medias.
function guardarArchivo() {
  const tmp = archivo + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ version, datos }));
  fs.renameSync(tmp, archivo);
}

// Las mismas reglas del navegador, corriendo acá para lo que marcan los teléfonos.
const memoria = {};
const ctx = { window: {}, localStorage: { getItem: k => (k in memoria ? memoria[k] : null), setItem: (k, v) => { memoria[k] = String(v); } }, console, crypto: crypto.webcrypto };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(raiz, 'js', 'reglas.js'), 'utf8'), ctx);
const A = ctx.window.Acceso;
const copia = x => JSON.parse(JSON.stringify(x));

function conReglas(fn) {
  A.usar(copia(datos));
  A.estado.turno = { usuarioId: 'telefono', desde: new Date().toISOString() };
  const r = fn(A);
  if (r && r.error) return r;
  const nuevo = copia(A.estado);
  nuevo.turno = null;
  datos = nuevo;
  version++;
  guardarArchivo();
  return r;
}

// El QR de la puerta cambia cada 30 segundos. Se acepta el actual y el anterior.
const ventana = () => Math.floor(Date.now() / 30000);
const codigoPuerta = w => crypto.createHmac('sha256', secreto).update(String(w)).digest('hex').slice(0, 12);
const puertaValida = c => typeof c === 'string' && [ventana(), ventana() - 1].some(w => codigoPuerta(w) === c);

function direccionRed() {
  for (const lista of Object.values(os.networkInterfaces())) {
    for (const i of lista || []) if (i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254')) return i.address;
  }
  return '127.0.0.1';
}
const direccion = () => `http://${direccionRed()}:${puerto}`;

// Últimas marcas con teléfono, para saludar en la pantalla de la puerta.
let recientes = [];
const iniciales = n => { const p = String(n).trim().split(/\s+/); return ((p[0] || '')[0] + ((p[1] || '')[0] || '')).toUpperCase(); };
const hhmm = iso => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function responder(res, estadoHttp, cuerpo) {
  res.writeHead(estadoHttp, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(cuerpo));
}
function leerCuerpo(req) {
  return new Promise((ok, mal) => {
    let t = '';
    req.on('data', c => { t += c; if (t.length > 15e6) { mal(new Error('grande')); req.destroy(); } });
    req.on('end', () => { try { ok(t ? JSON.parse(t) : {}); } catch (e) { mal(e); } });
  });
}

// Lo de su plan que el socio ve en su teléfono: plan y modalidad, vencimiento y su horario de hoy.
function planDe(p) {
  const pl = A.plan(p.plan), v = A.vigencia(p), h = A.horarioDe(A.modalidadHoy(p));
  const fc = s => s ? s.split('-').reverse().join('-') : null;
  return {
    plan: pl ? `${pl.nombre} · ${A.nombreModalidad(p.modalidad)}` : v.estado === 'vigente' ? 'Pase diario' : null,
    vence: pl && v.hasta ? fc(v.hasta) : null, vencido: v.estado === 'vencido',
    horario: h ? `${h[0]} a ${h[1]}` : 'hoy no abre',
  };
}

// Lo que ve el teléfono: solo lo suyo, nunca datos de otros.
function resultadoTelefono(r) {
  const base = r.p ? Object.assign({ nombre: r.p.nombre, iniciales: iniciales(r.p.nombre), foto: r.p.foto || null }, planDe(r.p)) : {};
  if (r.tipo === 'entrada') return Object.assign(base, { tipo: 'entrada', hora: hhmm(r.estadia.entrada), sinSalidaAnterior: !!r.cerroVieja });
  if (r.tipo === 'salida') return Object.assign(base, { tipo: 'salida', hora: hhmm(r.estadia.salida), minutos: Math.round((new Date(r.estadia.salida) - new Date(r.estadia.entrada)) / 60000) });
  if (r.tipo === 'reciente') return Object.assign(base, { tipo: 'reciente', hora: hhmm(r.desde) });
  if (r.tipo === 'bloqueado') return Object.assign(base, { tipo: 'bloqueado', motivo: r.motivo });
  return Object.assign(base, { tipo: r.tipo });
}

// Pantalla de la puerta: las últimas marcas de hoy (entradas y salidas, también las del mesón), con el nombre corto
// («Valentina M.»), y el horario de hoy de cada modalidad.
const fechaLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nombreCorto = n => { const p = String(n || '').trim().split(/\s+/); return p[0] + (p[1] ? ` ${p[1][0]}.` : ''); };
function ultimasMarcas() {
  if (!datos) return [];
  const hoy = fechaLocal(new Date()), lista = [];
  const personas = new Map(datos.personas.map(p => [p.id, p]));
  for (const e of datos.estadias) {
    const p = personas.get(e.personaId);
    if (e.anulada || !p) continue;
    if (fechaLocal(new Date(e.entrada)) === hoy) lista.push({ cuando: e.entrada, tipo: 'entrada', nombre: nombreCorto(p.nombre) });
    if (e.salida && e.fin === 'normal' && fechaLocal(new Date(e.salida)) === hoy) lista.push({ cuando: e.salida, tipo: 'salida', nombre: nombreCorto(p.nombre) });
  }
  return lista.sort((a, b) => b.cuando.localeCompare(a.cuando)).slice(0, 6).map(x => Object.assign(x, { hora: hhmm(x.cuando) }));
}
// Abierto o cerrado a mano desde el logo del menú: la puerta lo muestra junto al horario (se lee directo de los
// datos, sin pasar por las reglas, porque la puerta pregunta cada segundo).
function estadoLocal() {
  if (!datos || !datos.ajustes) return null;
  const x = datos.ajustes.apertura, ahora = new Date();
  return x && new Date(x.desde) <= ahora && ahora < new Date(x.hasta) ? { abierto: x.abierto, aMano: true, hasta: x.hasta } : { aMano: false };
}
function horariosHoy() {
  if (!datos || !datos.ajustes || !datos.ajustes.modalidades) return [];
  const d = new Date().getDay(), k = d === 0 ? 'domingo' : d === 6 ? 'sabado' : 'semana';
  return datos.ajustes.modalidades.map(m => ({ nombre: m.nombre, horario: m.horario[k] ? `${m.horario[k][0]} a ${m.horario[k][1]}` : 'no abre' }));
}

const tipos = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json' };

http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://x');
  const ruta = decodeURIComponent(url.pathname);
  try {
    if (ruta === '/api/version') return responder(res, 200, { version });
    if (ruta === '/api/estado' && req.method === 'GET') return responder(res, 200, { version, datos });
    if (ruta === '/api/estado' && req.method === 'PUT') {
      const c = await leerCuerpo(req);
      if (c.base !== version) return responder(res, 409, { version, datos });
      datos = c.datos; if (datos) datos.turno = null;
      version++;
      guardarArchivo();
      return responder(res, 200, { version });
    }
    if (ruta === '/api/red') return responder(res, 200, { direccion: direccion() });
    if (ruta === '/api/puerta') {
      const ahora = Date.now();
      recientes = recientes.filter(x => ahora - x.cuando < 8000);
      return responder(res, 200, { url: `${direccion()}/t.html?p=${codigoPuerta(ventana())}`, venceEn: 30000 - (ahora % 30000), recientes, ultimas: ultimasMarcas(), horarios: horariosHoy(), local: estadoLocal(), listo: !!datos });
    }
    if (ruta === '/api/vinculo') {
      const c = url.searchParams.get('c') || '';
      const v = datos && (datos.vinculos || []).find(x => x.codigo === c);
      if (!v || v.usado || new Date(v.vence).getTime() < Date.now()) return responder(res, 404, { error: 'Este código ya se usó o venció. Pide uno nuevo en recepción.' });
      const p = datos.personas.find(x => x.id === v.personaId);
      return responder(res, 200, { nombre: p.nombre, iniciales: iniciales(p.nombre) });
    }
    if (ruta === '/api/ligar' && req.method === 'POST') {
      if (!datos) return responder(res, 503, { error: 'Recepción todavía no ha abierto el sistema.' });
      const c = await leerCuerpo(req);
      const r = conReglas(R => R.ligarTelefono(String(c.codigo || '')));
      if (r.error) return responder(res, 400, { error: r.error });
      return responder(res, 200, { token: r.token, nombre: r.persona.nombre, iniciales: iniciales(r.persona.nombre) });
    }
    if (ruta === '/api/marcar' && req.method === 'POST') {
      if (!datos) return responder(res, 503, { error: 'Recepción todavía no ha abierto el sistema.' });
      const c = await leerCuerpo(req);
      if (!puertaValida(c.puerta)) return responder(res, 400, { error: 'El código de la puerta ya cambió. Escanéalo de nuevo.' });
      const r = conReglas(R => R.marcarConTelefono(String(c.token || '')));
      const salida = resultadoTelefono(r);
      if (['entrada', 'salida', 'bloqueado'].includes(salida.tipo)) recientes.push({ cuando: Date.now(), nombre: salida.nombre, iniciales: salida.iniciales, foto: salida.foto, tipo: salida.tipo, hora: salida.hora || hhmm(new Date().toISOString()), plan: salida.plan || null, motivo: salida.motivo || null });
      return responder(res, 200, salida);
    }
    if (ruta === '/api/yo') {
      if (!datos) return responder(res, 200, { ligado: false });
      A.usar(copia(datos));
      const p = A.porToken(url.searchParams.get('t') || '');
      return responder(res, 200, p ? Object.assign({ ligado: true, nombre: p.nombre, iniciales: iniciales(p.nombre), dentro: !!A.abiertaDe(p.id) }, planDe(p)) : { ligado: false });
    }
    if (ruta.startsWith('/api/')) return responder(res, 404, { error: 'No existe' });

    // Archivos de la maqueta. La carpeta de datos nunca se sirve.
    const destino = path.normalize(path.join(raiz, ruta === '/' ? 'index.html' : ruta));
    if (!destino.startsWith(raiz + path.sep) || destino.startsWith(dirDatos + path.sep) || destino === dirDatos) { res.writeHead(403); return res.end(); }
    fs.readFile(destino, (err, cont) => {
      if (err) { res.writeHead(404); return res.end('No encontrado'); }
      res.writeHead(200, { 'Content-Type': tipos[path.extname(destino)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(cont);
    });
  } catch (e) {
    responder(res, 400, { error: 'Solicitud no válida.' });
  }
}).listen(puerto, '0.0.0.0', () => {
  console.log(`Recepción:            http://127.0.0.1:${puerto}`);
  console.log(`Pantalla de la puerta: http://127.0.0.1:${puerto}/puerta.html`);
  console.log(`Teléfonos en el wifi:  ${direccion()}`);
});
