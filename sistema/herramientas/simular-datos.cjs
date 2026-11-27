// Reemplaza los datos del sistema por datos de prueba de un gimnasio con mucho movimiento (generar-dia-pesado.cjs),
// conservando los usuarios (tu usuario, tu foto y tu clave) y los ajustes (planes, precios y horarios).
// Antes guarda un respaldo de los datos actuales en Documentos/Control de acceso - respaldos.
//   node herramientas/simular-datos.cjs            el día pesado es hoy, hasta ahora
//   node herramientas/simular-datos.cjs --ayer     el día pesado es ayer, completo y cerrado (útil de madrugada,
//                                                  con el gimnasio cerrado: si no, hoy quedaría vacío)
// Si el servidor (servir.cjs) está andando, los datos se cargan en él y los equipos abiertos los ven en segundos;
// si no, se escriben en datos/estado.json para la próxima vez que se abra.
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');

const SISTEMA = path.resolve(__dirname, '..');
const ARCHIVO = path.join(SISTEMA, 'datos', 'estado.json');
// Los respaldos van a Documentos/Control de acceso - respaldos (en el escritorio de OneDrive) si existe esa carpeta;
// en otro computador, a datos/respaldos (que no se sube a GitHub).
const DOCUMENTOS = path.join(os.homedir(), 'OneDrive', 'Desktop', 'Documentos');
const RESPALDOS = fs.existsSync(DOCUMENTOS) ? path.join(DOCUMENTOS, 'Control de acceso - respaldos') : path.join(__dirname, '..', 'datos', 'respaldos');
const SERVIDOR = 'http://127.0.0.1:3040';
const dos = (n) => String(n).padStart(2, '0');
const sello = (d) => `${dos(d.getDate())}-${dos(d.getMonth() + 1)}-${d.getFullYear()}-${dos(d.getHours())}${dos(d.getMinutes())}`;

async function main() {
  // 1. Los datos de ahora: del servidor si está andando; si no, del archivo.
  let actual = null, enServidor = false;
  try { actual = await (await fetch(`${SERVIDOR}/api/estado`)).json(); enServidor = true; } catch { /* servidor apagado */ }
  if (!actual) actual = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'));
  if (!actual || !actual.datos) throw new Error('No se encontraron los datos actuales del sistema.');

  // 2. Respaldo.
  fs.mkdirSync(RESPALDOS, { recursive: true });
  const respaldo = path.join(RESPALDOS, `respaldo-datos-antes-de-simular-${sello(new Date())}.json`);
  fs.writeFileSync(respaldo, JSON.stringify(actual));
  console.log(`Respaldo de los datos actuales: ${respaldo}`);

  // 3. Los datos de prueba (con --ayer, ayer completo hasta después del cierre).
  const temporal = path.join(os.tmpdir(), `advance-gym-simulado-${Date.now()}.json`);
  const args = [path.join(__dirname, 'generar-dia-pesado.cjs'), SISTEMA, temporal];
  if (process.argv.includes('--ayer')) {
    const ayer = new Date(); ayer.setDate(ayer.getDate() - 1);
    args.push(`${ayer.getFullYear()}-${dos(ayer.getMonth() + 1)}-${dos(ayer.getDate())}T23:45:00`);
  }
  console.log(execFileSync(process.execPath, args, { encoding: 'utf8' }));
  const datos = JSON.parse(fs.readFileSync(temporal, 'utf8'));
  fs.unlinkSync(temporal);

  // 4. Se conservan los usuarios y los ajustes de ahora (la apertura a mano vuelve al horario).
  datos.usuarios = actual.datos.usuarios;
  datos.ajustes = Object.assign({}, actual.datos.ajustes, { apertura: null });
  datos.turno = null;
  // Los datos de prueba los registra el usuario «u-demo»; si ya no existe, quedan a nombre del primer administrador.
  if (!datos.usuarios.some((u) => u.id === 'u-demo')) {
    const admin = (datos.usuarios.find((u) => u.rol === 'dueno') || datos.usuarios[0]).id;
    const texto = JSON.stringify(datos).split('"u-demo"').join(JSON.stringify(admin));
    Object.assign(datos, JSON.parse(texto));
  }

  // 5. Cargar.
  if (enServidor) {
    const r = await fetch(`${SERVIDOR}/api/estado`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: actual.version, datos }) });
    if (!r.ok) throw new Error(`El servidor no aceptó los datos (${r.status}). Vuelve a intentarlo.`);
    console.log('Listo: los datos de prueba quedaron cargados. Los equipos abiertos los ven en unos segundos.');
  } else {
    fs.writeFileSync(ARCHIVO, JSON.stringify({ version: (actual.version || 1) + 1, datos }));
    console.log('Listo: los datos de prueba quedaron en datos/estado.json (el servidor estaba apagado).');
  }
}

main().catch((e) => { console.error(`No se pudo: ${e.message}`); process.exitCode = 1; });
