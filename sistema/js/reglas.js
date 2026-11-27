/* Reglas de acceso · una sola fuente para el mesón (y después la tablet).
   Sigue el diagrama del doc: pasos 1 a 27. Los datos viven en el navegador
   (localStorage) porque es una maqueta; el respaldo diario cubre el paso 24. */
(function () {
  'use strict';

  const CLAVE = 'acceso-mvp-v1';
  const CLAVE_RESPALDO = 'acceso-mvp-v1-respaldo';
  const HORA = 3600000;
  const DIA = 86400000;
  // Una salida antes de estos minutos desde la entrada se confirma (o, con el QR, no se marca): suele ser un error.
  const SALIDA_RAPIDA = 5;

  // ---------- Fechas (siempre hora local del computador) ----------
  const pad = n => String(n).padStart(2, '0');
  const fechaISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const leerFecha = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const sumarDias = (s, n) => { const d = leerFecha(s); d.setDate(d.getDate() + n); return fechaISO(d); };
  const diasEntre = (a, b) => Math.round((leerFecha(b) - leerFecha(a)) / DIA);
  // Suma meses sin que el día se corra: 31 ene + 1 mes = 28 feb, y desde el ancla 31 ene + 2 meses = 31 mar.
  const sumarMeses = (s, n) => {
    const d = leerFecha(s);
    const dia = d.getDate();
    const destino = new Date(d.getFullYear(), d.getMonth() + n, 1);
    const ultimo = new Date(destino.getFullYear(), destino.getMonth() + 1, 0).getDate();
    destino.setDate(Math.min(dia, ultimo));
    return fechaISO(destino);
  };
  const hhmm = iso => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const fechaCorta = s => { const [y, m, d] = s.slice(0, 10).split('-'); return `${d}-${m}-${y}`; };
  const duracion = ms => {
    const min = Math.max(0, Math.round(ms / 60000));
    const h = Math.floor(min / 60);
    return h ? `${h} h ${pad(min % 60)} min` : `${min} min`;
  };

  // ---------- RUT ----------
  const limpiarRut = r => String(r || '').replace(/[^0-9kK]/g, '').toUpperCase();
  const dvRut = cuerpo => {
    let s = 0, m = 2;
    for (let i = cuerpo.length - 1; i >= 0; i--) { s += Number(cuerpo[i]) * m; m = m === 7 ? 2 : m + 1; }
    const r = 11 - (s % 11);
    return r === 11 ? '0' : r === 10 ? 'K' : String(r);
  };
  const rutValido = r => {
    const l = limpiarRut(r);
    if (l.length < 2) return false;
    const c = l.slice(0, -1);
    return /^\d+$/.test(c) && dvRut(c) === l.slice(-1);
  };
  const formatoRut = r => {
    const l = limpiarRut(r);
    if (l.length < 2) return r || '';
    return l.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + l.slice(-1);
  };

  const sinTildes = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pesos = n => '$' + Math.round(n || 0).toLocaleString('es-CL');

  // ---------- Planes de Advance Salud · Santa Juana ----------
  // Hoja «Planes y precios» del 25-11-2026: uso libre, sin límite de días; valores con IVA incluido.
  // Dos modalidades con su horario. Cada plan tiene un precio en cada modalidad (null = no existe en esa).
  function ajustesAdvance() {
    return {
      modalidades: [
        { id: 'full', nombre: 'Full', horario: { semana: ['07:00', '23:30'], sabado: ['08:00', '20:00'], domingo: null } },
        { id: 'diurno', nombre: 'Diurno', horario: { semana: ['10:00', '20:00'], sabado: ['10:00', '20:00'], domingo: null } },
      ],
      paseDiario: { full: 3500, diurno: 3000 },
      planes: [
        { id: 'mensual', nombre: 'Mensual', meses: 1, precios: { full: 27000, diurno: 22000 } },
        { id: 'trimestral', nombre: 'Trimestral', meses: 3, precios: { full: 72000, diurno: 57000 } },
        { id: 'semestral', nombre: 'Semestral', meses: 6, precios: { full: 138000, diurno: 108000 }, controles: 1, controlMes: 3 },
        { id: 'anual', nombre: 'Anual', meses: 12, precios: { full: 252000, diurno: 192000 }, controles: 2, cuotas: 3, congelamiento: 30 },
        { id: 'escolar', nombre: 'Escolar', meses: 1, especial: true, precios: { full: null, diurno: 16000 }, requisito: 'Certificado de alumno regular y autorización del apoderado (menor de 18)' },
        { id: 'universitario', nombre: 'Universitario / técnico', meses: 1, especial: true, precios: { full: 22000, diurno: 18000 }, requisito: 'Credencial o certificado de alumno regular vigente' },
        { id: 'universitario-semestral', nombre: 'Universitario semestral', meses: 6, especial: true, precios: { full: 114000, diurno: null }, requisito: 'Credencial o certificado de alumno regular vigente · pago único por 6 meses' },
        { id: 'advance-60', nombre: 'Advance 60+', meses: 1, especial: true, precios: { full: 20000, diurno: 16000 }, requisito: 'Cédula de identidad (60 años o más)', examenObligatorio: true },
      ],
      // Beneficios: % de descuento y valor del examen médico de ingreso (gratis desde el trimestral y con pre-inscripción).
      beneficios: { preinscripcion: 20, duo: 10, examen: 10000 },
    };
  }

  // ---------- Estado ----------
  let estado = null;
  let avisoCarga = null;

  function cargar() {
    const crudo = localStorage.getItem(CLAVE);
    if (crudo) {
      try {
        const datos = JSON.parse(crudo);
        if (datos && datos.version === 1) { estado = datos; migrar(); return estado; }
        throw new Error('versión');
      } catch (_) {
        // Paso 24: archivo dañado. Se arranca desde el último respaldo y se avisa.
        const respaldo = leerRespaldo();
        if (respaldo) {
          estado = respaldo.datos;
          avisoCarga = `Los datos estaban dañados. Se recuperó el respaldo del ${fechaCorta(respaldo.fecha)}.`;
          guardar();
          return estado;
        }
        avisoCarga = 'Los datos estaban dañados y no había respaldo. Se cargó el ejemplo.';
      }
    }
    estado = window.Semilla.crear(new Date());
    guardar();
    migrar();
    return estado;
  }

  // Quien no tenga QR (datos de antes) recibe uno.
  // También: listas nuevas (caja, avisos de cobro) y el número de comprobante de los pagos de antes,
  // por orden de fecha (así todos los equipos les ponen el mismo número).
  function migrar() {
    let cambio = false;
    for (const k of ['telefonos', 'vinculos', 'cajas', 'avisos']) if (!estado[k]) { estado[k] = []; cambio = true; }
    // Ajustes de antes (un solo horario y un precio por plan): pasan a los planes de Advance Salud.
    if (!estado.ajustes.modalidades) {
      const a = estado.ajustes;
      estado.ajustes = Object.assign({ aforo: a.aforo || 25, horasAviso: a.horasAviso || 3 }, ajustesAdvance());
      cambio = true;
    }
    estado.personas.forEach(p => { if (p.plan && !p.modalidad) { p.modalidad = 'full'; cambio = true; } });
    estado.pagos.forEach(x => { if (!x.modalidad) { x.modalidad = 'full'; cambio = true; } });
    estado.personas.forEach(p => { if (!p.qr) { p.qr = generarQR(); cambio = true; } });
    const sinNumero = estado.pagos.filter(x => !x.numero).sort((a, b) => a.cuando.localeCompare(b.cuando) || a.id.localeCompare(b.id));
    if (sinNumero.length) {
      let n = Math.max(0, ...estado.pagos.map(x => x.numero || 0));
      sinNumero.forEach(x => { x.numero = ++n; });
      cambio = true;
    }
    if (cambio) guardar();
  }

  // Código del QR: 12 dígitos. Solo números, porque un lector USB «escribe» el código como un teclado
  // y los guiones o letras cambian según la distribución del teclado. Un RUT nunca tiene 12 dígitos.
  function generarQR() {
    let c;
    do { c = String(Math.floor(1 + Math.random() * 9)) + Array.from({ length: 11 }, () => Math.floor(Math.random() * 10)).join(''); }
    while (estado && estado.personas.some(p => p.qr === c));
    return c;
  }
  const esCodigoQR = t => /^\s*\d{12}\s*$/.test(String(t || ''));
  const porQR = codigo => { const c = String(codigo || '').replace(/\D/g, ''); return estado.personas.find(p => p.qr === c && !p.eliminado) || null; };
  function cambiarQR(id) {
    const p = persona(id);
    p.qr = generarQR();
    evento('qr', { personaId: id, texto: 'QR cambiado: el anterior ya no sirve' });
    guardar();
    return p.qr;
  }

  // Escanear: con «decide solo», si está dentro hace poco es salida; si entró hace menos de 2 minutos
  // es el mismo QR leído dos veces; si su entrada abierta es antigua, se trata como olvidada y es una entrada nueva.
  function decidirEscaneo(id, modo, ahora = new Date()) {
    const ab = abiertaDe(id);
    const min = ab ? (ahora - new Date(ab.entrada)) / 60000 : null;
    if (ab && min < SALIDA_RAPIDA) return { accion: 'reciente', desde: ab.entrada };
    if (modo === 'entrada') return { accion: 'entrada' };
    if (modo === 'salida') return { accion: 'salida' };
    if (ab && min / 60 < estado.ajustes.horasAviso) return { accion: 'salida' };
    return { accion: 'entrada' };
  }

  // «No, está entrando»: la estadía que se iba a cerrar queda como sin salida.
  function cerrarSinSalida(estadiaId) {
    const e = estado.estadias.find(x => x.id === estadiaId);
    if (!e) return;
    e.fin = 'sin-salida'; e.finCuando = new Date().toISOString();
    guardar();
  }

  // ---------- Teléfono del socio ----------
  function azarSeguro(n) {
    const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
    const c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : null;
    const a = new Uint8Array(n);
    if (c) c.getRandomValues(a); else for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.from(a, x => abc[x % abc.length]).join('');
  }
  // Recepción, con la persona al frente, crea un código para ligar: sirve una vez y vence en 10 minutos.
  function crearVinculo(personaId) {
    const ahora = Date.now();
    estado.vinculos = estado.vinculos.filter(v => !v.usado && new Date(v.vence).getTime() > ahora);
    const v = { codigo: azarSeguro(16), personaId, vence: new Date(ahora + 10 * 60000).toISOString(), usado: false, creadoPor: estado.turno && estado.turno.usuarioId };
    estado.vinculos.push(v);
    guardar();
    return v;
  }
  function telefonoDe(personaId) { return (estado.telefonos || []).find(t => t.personaId === personaId && t.activo) || null; }
  function porToken(token) {
    const t = (estado.telefonos || []).find(x => x.token === token && x.activo);
    return t ? persona(t.personaId) : null;
  }
  // El teléfono escaneó el código de ligar: queda con una llave secreta. Un teléfono por socio.
  function ligarTelefono(codigo) {
    const v = (estado.vinculos || []).find(x => x.codigo === codigo);
    if (!v || v.usado || new Date(v.vence).getTime() < Date.now()) return { error: 'Este código ya se usó o venció. Pide uno nuevo en recepción.' };
    v.usado = true;
    estado.telefonos.forEach(t => { if (t.personaId === v.personaId && t.activo) { t.activo = false; t.desligado = new Date().toISOString(); } });
    const t = { token: azarSeguro(32), personaId: v.personaId, creado: new Date().toISOString(), activo: true, ligadoPor: v.creadoPor };
    estado.telefonos.push(t);
    evento('telefono', { personaId: v.personaId, texto: 'Teléfono ligado' });
    guardar();
    return { token: t.token, persona: persona(v.personaId) };
  }
  function desligarTelefono(personaId) {
    estado.telefonos.forEach(t => { if (t.personaId === personaId && t.activo) { t.activo = false; t.desligado = new Date().toISOString(); } });
    evento('telefono', { personaId, texto: 'Teléfono desligado' });
    guardar();
  }
  // Marcar con el teléfono en la puerta: la misma regla de «decide solo».
  function marcarConTelefono(token) {
    const p = porToken(token);
    if (!p) return { tipo: 'no-ligado' };
    const d = decidirEscaneo(p.id, 'auto');
    if (d.accion === 'reciente') return { tipo: 'reciente', p, desde: d.desde };
    if (d.accion === 'salida') {
      const r = registrarSalida(p.id);
      return r.tipo === 'sin-entrada' ? { tipo: 'sin-entrada', p } : { tipo: 'salida', p, estadia: r.estadia };
    }
    const ev = evaluarEntrada(p.id);
    if (ev.tipo === 'duplicado') return { tipo: 'reciente', p, desde: ev.desde };
    if (ev.tipo !== 'ok') {
      const motivo = ev.tipo === 'vencido' ? `Tu plan venció el ${fechaCorta(ev.vigencia.hasta)}.` : ev.tipo === 'sin-plan' ? 'Paga tu pase diario en recepción.'
        : ev.tipo === 'horario' ? (aperturaManual() && !aperturaManual().abierto ? 'El gimnasio está cerrado por ahora.' : `Tu plan ${nombreModalidad(ev.modalidad)} es de ${textoHorario(ev.modalidad)}.`)
        : ev.tipo === 'congelado' ? `Tu plan está congelado hasta el ${fechaCorta(ev.congelado.hasta)}.` : `El gimnasio está lleno: ${ev.dentro} de ${ev.aforo}.`;
      const paraRecepcion = ev.tipo === 'vencido' ? `Plan vencido el ${fechaCorta(ev.vigencia.hasta)}` : ev.tipo === 'sin-plan' ? 'No pagó el pase diario'
        : ev.tipo === 'horario' ? `Fuera de su horario (${nombreModalidad(ev.modalidad)})` : ev.tipo === 'congelado' ? 'Plan congelado' : 'Aforo completo';
      evento('rechazo', { personaId: p.id, texto: `${paraRecepcion} · marcó con su teléfono; se le pidió pasar por recepción` });
      guardar();
      return { tipo: 'bloqueado', p, motivo, decision: ev };
    }
    const r = registrarEntrada(p.id, {});
    r.estadia.via = 'telefono';
    guardar();
    return { tipo: 'entrada', p, estadia: r.estadia, cerroVieja: r.cerroVieja };
  }

  function leerRespaldo() {
    try {
      const r = JSON.parse(localStorage.getItem(CLAVE_RESPALDO) || 'null');
      return r && r.datos && r.datos.version === 1 ? r : null;
    } catch (_) { return null; }
  }

  function guardar() {
    const hoy = fechaISO(new Date());
    const previo = leerRespaldo();
    const anterior = localStorage.getItem(CLAVE);
    // Paso 26: una copia por día, con lo que había antes del primer cambio del día.
    if (anterior && (!previo || previo.fecha !== hoy)) {
      try { localStorage.setItem(CLAVE_RESPALDO, JSON.stringify({ fecha: hoy, datos: JSON.parse(anterior) })); } catch (_) { /* respaldo dañado: se omite */ }
    }
    localStorage.setItem(CLAVE, JSON.stringify(estado));
    if (typeof api.alGuardar === 'function') api.alGuardar();
  }

  // Usa datos que llegan de otro lado (el servidor) sin avisar a nadie.
  function usar(datos) {
    estado = datos;
    migrar();
    try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (_) { /* sin espacio */ }
  }

  // Junta los cambios de este equipo con los de otro equipo, registro por registro:
  // lo que este equipo agregó o cambió desde la última vez gana; lo demás viene del otro lado.
  function fusionar(base, local, remoto) {
    const listas = ['personas', 'pagos', 'estadias', 'eventos', 'usuarios', 'telefonos', 'vinculos', 'cajas', 'avisos'];
    const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const salida = JSON.parse(JSON.stringify(remoto));
    for (const k of listas) {
      const b = new Map((base && base[k] || []).map(x => [x.id || x.token || x.codigo, x]));
      const r = new Map((remoto[k] || []).map(x => [x.id || x.token || x.codigo, x]));
      for (const x of local[k] || []) {
        const id = x.id || x.token || x.codigo;
        if (!b.has(id) || !igual(b.get(id), x)) r.set(id, x);
      }
      salida[k] = [...r.values()];
    }
    if (base && !igual(base.ajustes, local.ajustes)) salida.ajustes = local.ajustes;
    salida.turno = local.turno;
    return salida;
  }

  function reemplazar(datos) {
    if (!datos || datos.version !== 1 || !Array.isArray(datos.personas)) throw new Error('El archivo no es un respaldo de este sistema.');
    estado = datos;
    guardar();
  }

  // ---------- Consultas ----------
  const persona = id => estado.personas.find(p => p.id === id);
  const usuario = id => estado.usuarios.find(u => u.id === id);
  const abierta = e => !e.anulada && !e.fin;
  const abiertas = () => estado.estadias.filter(abierta);
  const abiertaDe = id => estado.estadias.find(e => e.personaId === id && abierta(e));
  const dentro = () => abiertas().length;

  function vigencia(p, ahora = new Date()) {
    const hoy = fechaISO(ahora);
    if (!p.vigenteHasta) return { estado: 'sin-plan' };
    if (p.vigenteHasta >= hoy) return { estado: 'vigente', hasta: p.vigenteHasta, quedan: diasEntre(hoy, p.vigenteHasta) };
    // Quien nunca pagó un plan (solo pases diarios) no queda «vencido» al otro día: vuelve a «sin plan».
    if (!p.plan) return { estado: 'sin-plan' };
    const vencido = diasEntre(p.vigenteHasta, hoy);
    return { estado: 'vencido', hasta: p.vigenteHasta, vencido };
  }

  function plan(id) { return estado.ajustes.planes.find(x => x.id === id); }

  // ---------- Modalidades: Full y Diurno, cada una con su horario ----------
  const modalidad = id => estado.ajustes.modalidades.find(m => m.id === id) || estado.ajustes.modalidades[0];
  const nombreModalidad = id => modalidad(id).nombre;
  // Horario de una modalidad en un día: [abre, cierra] o null si ese día no abre.
  function horarioDe(modId, fecha = new Date()) {
    const h = modalidad(modId).horario, d = fecha.getDay();
    return (d === 0 ? h.domingo : d === 6 ? h.sabado : h.semana) || null;
  }
  // El local abre con el horario Full.
  const horarioLocal = (fecha = new Date()) => horarioDe('full', fecha);
  function dentroDeHorario(modId, ahora = new Date()) {
    // Abierto o cerrado a mano (desde el logo del menú): cerrado no entra nadie; abierto entra el horario Full.
    const m = aperturaManual(ahora);
    if (m && !m.abierto) return false;
    if (m && m.abierto && modalidad(modId).id === 'full') return true;
    const h = horarioDe(modId, ahora);
    if (!h) return false;
    const t = hhmm(ahora.toISOString());
    return t >= h[0] && t < h[1];
  }
  // Abrir o cerrar el gimnasio a mano (el logo del menú, siempre con la clave del dueño). Queda en
  // ajustes.apertura = { abierto, desde, hasta, por, autorizo } y dura hasta el siguiente cambio del horario:
  // si se cierra, hasta la próxima apertura; si se abre fuera de hora, hasta el cierre de hoy o hasta medianoche.
  // Si lo pedido es lo mismo que dice el horario (abrir algo que se cerró a mano en horario), vuelve al horario.
  function aperturaManual(ahora = new Date()) {
    const x = estado.ajustes.apertura;
    return x && new Date(x.desde) <= ahora && ahora < new Date(x.hasta) ? x : null;
  }
  function abiertoPorHorario(ahora = new Date()) {
    const h = horarioLocal(ahora);
    if (!h) return false;
    const t = hhmm(ahora.toISOString());
    return t >= h[0] && t < h[1];
  }
  function localAbierto(ahora = new Date()) {
    const m = aperturaManual(ahora);
    return m ? m.abierto : abiertoPorHorario(ahora);
  }
  const aLas = (fecha, texto) => { const [h, m] = texto.split(':').map(Number); const d = new Date(fecha); d.setHours(h, m, 0, 0); return d; };
  function proximaApertura(ahora = new Date()) {
    for (let i = 0; i < 8; i++) {
      const d = new Date(ahora); d.setDate(d.getDate() + i);
      const h = horarioLocal(d);
      if (h && aLas(d, h[0]) > ahora) return aLas(d, h[0]);
    }
    return null;
  }
  function planApertura(abrir, ahora = new Date()) {
    if (abrir === abiertoPorHorario(ahora)) return { vuelve: true };
    if (abrir) {
      const h = horarioLocal(ahora), cierre = h && aLas(ahora, h[1]), medianoche = new Date(ahora);
      medianoche.setHours(24, 0, 0, 0);
      return { hasta: cierre && cierre > ahora ? cierre : medianoche };
    }
    return { hasta: proximaApertura(ahora) || new Date(ahora.getTime() + 86400000) };
  }
  function abrirCerrarLocal(abrir, autorizoId) {
    const ahora = new Date(), pa = planApertura(abrir, ahora), u = usuario(autorizoId);
    estado.ajustes.apertura = pa.vuelve ? null
      : { abierto: abrir, desde: ahora.toISOString(), hasta: pa.hasta.toISOString(), por: estado.turno && estado.turno.usuarioId, autorizo: autorizoId };
    evento('local', { texto: `${abrir ? 'Abrió' : 'Cerró'} el gimnasio ${pa.vuelve ? '· vuelve al horario' : 'manualmente'} · autorizó ${u ? u.nombre : 'el dueño'}` });
    guardar();
    return pa;
  }
  // «lun a vie 07:00 a 23:30 · sáb 08:00 a 20:00»
  function textoHorario(modId) {
    const h = modalidad(modId).horario, f = x => `${x[0]} a ${x[1]}`, partes = [];
    if (h.semana && h.sabado && h.semana.join() === h.sabado.join()) partes.push(`lun a sáb ${f(h.semana)}`);
    else { if (h.semana) partes.push(`lun a vie ${f(h.semana)}`); if (h.sabado) partes.push(`sáb ${f(h.sabado)}`); }
    if (h.domingo) partes.push(`dom ${f(h.domingo)}`);
    return partes.join(' · ');
  }
  // Con qué modalidad entra hoy: un pase Full pagado hoy le da el horario Full; si no, la de su plan o la de su pase.
  function modalidadHoy(p, ahora = new Date()) {
    const hoy = fechaISO(ahora);
    const pases = estado.pagos.filter(x => x.personaId === p.id && !x.anulado && x.plan === 'pase' && x.hasta === hoy);
    if (pases.some(x => x.modalidad === 'full')) return 'full';
    if (p.plan && p.vigenteHasta && p.vigenteHasta >= hoy) return p.modalidad || 'full';
    if (pases.length) return pases[0].modalidad || 'full';
    return p.modalidad || 'full';
  }
  // Precio de un plan (o del pase) en una modalidad; null si ese plan no existe en esa modalidad.
  function precioDe(planId, modId = 'full') {
    if (planId === 'pase') return estado.ajustes.paseDiario[modId] ?? null;
    const pl = plan(planId);
    return pl ? (pl.precios[modId] ?? null) : null;
  }
  // El pago del plan que tiene ahora (el último que no está anulado).
  function pagoPlanActual(p) {
    return estado.pagos.filter(x => x.personaId === p.id && !x.anulado && x.plan === p.plan && plan(x.plan))
      .sort((a, b) => b.cuando.localeCompare(a.cuando))[0] || null;
  }

  function buscar(texto) {
    const q = sinTildes(texto).trim();
    if (!q) return [];
    const digitos = limpiarRut(texto);
    const soloRut = /^[0-9.\-kK\s]+$/.test(texto.trim()) && digitos.length >= 3;
    return estado.personas
      .filter(p => !p.eliminado)
      .filter(p => soloRut ? limpiarRut(p.rut).includes(digitos) : sinTildes(p.nombre).includes(q) || q.split(/\s+/).every(t => sinTildes(p.nombre).includes(t)))
      .sort((a, b) => a.nombre.localeCompare(b.nombre))
      .slice(0, 8);
  }

  function ultimaEstadia(id) {
    return estado.estadias.filter(e => e.personaId === id && !e.anulada).sort((a, b) => b.entrada.localeCompare(a.entrada))[0];
  }

  function evento(tipo, datos) {
    const e = Object.assign({ id: nuevoId(), tipo, cuando: new Date().toISOString(), usuarioId: estado.turno && estado.turno.usuarioId }, datos);
    estado.eventos.push(e);
    return e;
  }

  // ---------- Pasos 7, 8 y 10: qué pasa si aprieta Entrada ----------
  function evaluarEntrada(id, ahora = new Date()) {
    const p = persona(id);
    const abiertaAhora = abiertaDe(id);
    let antigua = null;
    if (abiertaAhora) {
      const horas = (ahora - new Date(abiertaAhora.entrada)) / HORA;
      if (horas < estado.ajustes.horasAviso) return { tipo: 'duplicado', desde: abiertaAhora.entrada };
      antigua = abiertaAhora; // olvidó la salida: se cerrará como «sin salida»
    }
    const v = vigencia(p, ahora);
    if (v.estado === 'sin-plan') return { tipo: 'sin-plan', antigua };
    if (v.estado === 'vencido') return { tipo: 'vencido', vigencia: v, antigua };
    const hoy = fechaISO(ahora);
    if (p.congelado && hoy >= p.congelado.desde && hoy <= p.congelado.hasta) return { tipo: 'congelado', congelado: p.congelado, antigua };
    const mod = modalidadHoy(p, ahora);
    if (!dentroDeHorario(mod, ahora)) return { tipo: 'horario', modalidad: mod, horario: horarioDe(mod, ahora), antigua };
    const ocupados = dentro() - (antigua ? 1 : 0);
    if (ocupados >= estado.ajustes.aforo) return { tipo: 'aforo', dentro: ocupados, aforo: estado.ajustes.aforo, antigua };
    return { tipo: 'ok', antigua };
  }

  // Paso 11. `como` dice por qué pasó si no era el camino normal: permiso del dueño. (Los días de gracia se
  // quitaron el 24-11-2026; las entradas antiguas con como = 'gracia' se siguen mostrando.)
  function registrarEntrada(id, como = {}) {
    const ahora = new Date();
    const vieja = abiertaDe(id);
    let cerroVieja = null;
    if (vieja) {
      vieja.fin = 'sin-salida';
      vieja.finCuando = ahora.toISOString();
      cerroVieja = vieja;
    }
    const e = {
      id: nuevoId(), personaId: id, entrada: ahora.toISOString(), salida: null, fin: null,
      entradaPor: estado.turno.usuarioId, salidaPor: null, anulada: false, cargadaDespues: false,
      como: como.permiso ? 'permiso' : null, correcciones: [],
    };
    estado.estadias.push(e);
    if (como.permiso) evento('permiso', { personaId: id, texto: como.permiso, autorizo: como.autorizo });
    guardar();
    return { estadia: e, cerroVieja };
  }

  // Pasos 16 y 17
  function registrarSalida(id) {
    const e = abiertaDe(id);
    if (!e) {
      evento('sin-entrada', { personaId: id, texto: 'Marcó salida sin entrada registrada' });
      guardar();
      return { tipo: 'sin-entrada' };
    }
    e.salida = new Date().toISOString();
    e.fin = 'normal';
    e.salidaPor = estado.turno.usuarioId;
    guardar();
    return { tipo: 'ok', estadia: e };
  }

  // Paso 18: deshacer al momento deja rastro.
  function deshacerEntrada(estadiaId, cerroViejaId) {
    const e = estado.estadias.find(x => x.id === estadiaId);
    if (!e) return;
    e.anulada = true;
    e.motivoAnulacion = 'Deshecha al momento';
    if (cerroViejaId) {
      const v = estado.estadias.find(x => x.id === cerroViejaId);
      if (v) { v.fin = null; v.finCuando = null; }
    }
    evento('deshacer', { personaId: e.personaId, texto: 'Entrada deshecha al momento' });
    guardar();
  }

  function deshacerSalida(estadiaId) {
    const e = estado.estadias.find(x => x.id === estadiaId);
    if (!e) return;
    e.salida = null; e.fin = null; e.salidaPor = null;
    evento('deshacer', { personaId: e.personaId, texto: 'Salida deshecha al momento' });
    guardar();
  }

  function rechazar(id, motivo, detalle) {
    evento('rechazo', { personaId: id || null, texto: motivo + (detalle ? ' · ' + detalle : '') });
    guardar();
  }

  // ---------- Pasos 1, 2 y 3 ----------
  function inscribir(datos) {
    const rut = formatoRut(datos.rut);
    const existe = estado.personas.find(p => !p.eliminado && limpiarRut(p.rut) === limpiarRut(rut));
    if (existe) throw new Error(`Ese RUT ya está inscrito a nombre de ${existe.nombre}.`);
    const p = {
      id: nuevoId(), tipo: datos.tipo || 'socio', nombre: datos.nombre.trim(), rut, telefono: datos.telefono.trim(),
      emergencia: { nombre: (datos.emergenciaNombre || '').trim(), telefono: (datos.emergenciaTelefono || '').trim() },
      foto: datos.foto || null, consentimiento: true, vigenteHasta: null, ancla: null, mesesPagados: 0,
      plan: null, creado: new Date().toISOString(), creadoPor: estado.turno.usuarioId, qr: generarQR(),
    };
    estado.personas.push(p);
    guardar();
    return p;
  }

  // Eliminar un socio no borra su historia: queda marcado como eliminado (cuándo, quién, quién autorizó y por qué),
  // deja de aparecer en las búsquedas, su QR deja de servir y su teléfono queda desligado. Sus visitas y pagos siguen.
  function eliminarPersona(id, motivo, autorizo) {
    const p = persona(id);
    if (abiertaDe(id)) throw new Error('Está dentro del gimnasio: marca su salida antes de eliminarlo.');
    const cuando = new Date().toISOString();
    p.eliminado = { cuando, por: estado.turno && estado.turno.usuarioId, autorizo: autorizo || null, motivo: motivo || '' };
    (estado.telefonos || []).forEach(t => { if (t.personaId === id && t.activo) { t.activo = false; t.desligado = cuando; } });
    evento('eliminado', { personaId: id, texto: 'Socio eliminado' + (motivo ? ' · ' + motivo : ''), autorizo: autorizo || null });
    guardar();
    return p;
  }

  // Restaurar a un socio eliminado: vuelve a aparecer y su QR vuelve a servir (el teléfono se liga de nuevo).
  // No se puede si mientras tanto se inscribió otra persona con su mismo RUT.
  function restaurarPersona(id, autorizo) {
    const p = persona(id);
    if (!p.eliminado) return p;
    const otro = estado.personas.find(x => x.id !== id && !x.eliminado && limpiarRut(x.rut) === limpiarRut(p.rut));
    if (otro) throw new Error(`Su RUT ya está inscrito a nombre de ${otro.nombre}.`);
    p.restaurado = Object.assign({}, p.eliminado, { restaurado: new Date().toISOString(), restauroAutorizo: autorizo || null });
    delete p.eliminado;
    evento('restaurado', { personaId: id, texto: 'Socio restaurado', autorizo: autorizo || null });
    guardar();
    return p;
  }

  function editarPersona(id, cambios) {
    const p = persona(id);
    if (cambios.rut) {
      const otro = estado.personas.find(x => x.id !== id && !x.eliminado && limpiarRut(x.rut) === limpiarRut(cambios.rut));
      if (otro) throw new Error(`Ese RUT ya está inscrito a nombre de ${otro.nombre}.`);
      cambios.rut = formatoRut(cambios.rut);
    }
    Object.assign(p, cambios);
    guardar();
    return p;
  }

  // Punto 3 del doc: cada pago suma su período desde el vencimiento si sigue vigente,
  // o parte el día del pago si ya venció. El ancla evita que el día se corra.
  function calcularPeriodo(p, planId, ahora = new Date()) {
    const hoy = fechaISO(ahora);
    if (planId === 'pase') return { desde: hoy, hasta: hoy, ancla: p.ancla, mesesPagados: p.mesesPagados, pase: true };
    const pl = plan(planId);
    const sigue = p.tipo === 'socio' && p.vigenteHasta && p.vigenteHasta >= hoy && p.ancla;
    const ancla = sigue ? p.ancla : hoy;
    const meses = (sigue ? p.mesesPagados : 0) + pl.meses;
    const desde = sigue ? sumarDias(p.vigenteHasta, 1) : hoy;
    // Días que el congelamiento ya sumó al vencimiento (26-11): se mantienen al renovar. Antes la renovación se
    // calculaba desde el ancla sin ellos y el plan nuevo quedaba más corto.
    const extra = sigue ? Math.max(0, diasEntre(sumarDias(sumarMeses(p.ancla, p.mesesPagados), -1), p.vigenteHasta)) : 0;
    return { desde, hasta: sumarDias(sumarMeses(ancla, meses), extra - 1), ancla, mesesPagados: meses };
  }

  const MEDIOS = ['Débito', 'Efectivo', 'Crédito', 'Transferencia'];
  const siguienteNumero = () => Math.max(0, ...estado.pagos.map(x => x.numero || 0)) + 1;
  // Examen médico de ingreso: gratis desde el trimestral (3 meses o más) y con la pre-inscripción.
  function precioExamen(planId, beneficio) {
    const pl = plan(planId);
    return beneficio === 'preinscripcion' || (pl && pl.meses >= 3) ? 0 : estado.ajustes.beneficios.examen;
  }
  // Primer pago de un plan: todavía no tiene ningún plan pagado (ahí van la pre-inscripción y el examen de ingreso).
  const esPrimerPlan = p => !estado.pagos.some(x => x.personaId === p.id && !x.anulado && plan(x.plan));

  // Un pago guarda la modalidad, el precio de lista y el total del plan (si es otro, con su motivo: un beneficio o
  // un descuento escrito). El anual puede ir en 2 o 3 cuotas: hoy se cobra la primera y las otras quedan por cobrar.
  // El examen médico de ingreso se suma a lo cobrado. En efectivo guarda lo recibido y el vuelto.
  // `monto` es el total del plan (con su descuento); lo cobrado hoy es la cuota (o el total) más el examen.
  function registrarPago(id, planId, monto, medio, extra = {}) {
    const p = persona(id);
    const pl = planId === 'pase' ? null : plan(planId);
    if (planId !== 'pase' && !pl) throw new Error('Ese plan no existe.');
    const mod = extra.modalidad || modalidadHoy(p);
    const precio = precioDe(planId, mod);
    if (precio == null) throw new Error(`${pl ? pl.nombre : 'El pase diario'} no existe en modalidad ${nombreModalidad(mod)}.`);
    if (pl && pl.requisito && !extra.requisito) throw new Error(`Falta revisar el requisito: ${pl.requisito}.`);
    const examen = extra.examen ? precioExamen(planId, extra.beneficio) : null;
    if (pl && pl.examenObligatorio && examen === null && !p.examenIngreso) throw new Error('Este plan exige el examen médico de ingreso.');
    const total = Number(monto) || 0;
    const motivo = String(extra.motivo || '').trim();
    if (total !== precio && !motivo) throw new Error(total < precio ? 'Escribe el motivo del descuento.' : 'Escribe por qué se cobra otro monto.');
    const n = pl && pl.cuotas && Number(extra.cuotas) > 1 ? Math.min(pl.cuotas, Math.round(Number(extra.cuotas))) : 1;
    const cuota = n > 1 ? Math.round(total / n) : total;
    const cobrado = cuota + (examen || 0);
    const recibido = medio === 'Efectivo' && Number(extra.recibido) > 0 ? Number(extra.recibido) : null;
    if (recibido !== null && recibido < cobrado) throw new Error('Lo recibido es menos que el monto.');
    const per = calcularPeriodo(p, planId);
    const pago = {
      id: nuevoId(), numero: siguienteNumero(), personaId: id, cuando: new Date().toISOString(), plan: planId, modalidad: mod,
      precio, total, monto: cobrado, medio, motivoMonto: total !== precio ? motivo : null, beneficio: extra.beneficio || null,
      examen: examen === null ? null : { monto: examen }, requisito: pl && pl.requisito ? pl.requisito : null,
      cuotas: n > 1 ? { de: n, monto: cuota } : null,
      recibido, vuelto: recibido !== null ? recibido - cobrado : null,
      desde: per.desde, hasta: per.hasta, usuarioId: estado.turno.usuarioId, anulado: false,
    };
    estado.pagos.push(pago);
    if (examen !== null) p.examenIngreso = { cuando: pago.cuando, pagoId: pago.id };
    if (per.pase) {
      if (!p.vigenteHasta || p.vigenteHasta < per.hasta) p.vigenteHasta = per.hasta;
    } else {
      p.tipo = 'socio';
      p.plan = planId;
      p.modalidad = mod;
      p.ancla = per.ancla;
      p.mesesPagados = per.mesesPagados;
      p.vigenteHasta = per.hasta;
    }
    guardar();
    return pago;
  }

  // Cuotas del anual que faltan: la 2 vence un mes después del pago, la 3 dos meses después. La última ajusta el redondeo.
  function cuotasPendientes(p) {
    const r = [];
    estado.pagos.filter(x => x.personaId === p.id && !x.anulado && x.cuotas && x.cuotas.de > 1).forEach(x => {
      const pagadas = estado.pagos.filter(y => y.plan === 'cuota' && y.origen === x.id && !y.anulado).map(y => y.cuota);
      for (let k = 2; k <= x.cuotas.de; k++) if (!pagadas.includes(k)) {
        r.push({ pago: x, cuota: k, de: x.cuotas.de, vence: sumarMeses(fechaISO(new Date(x.cuando)), k - 1),
          monto: k === x.cuotas.de ? x.total - x.cuotas.monto * (x.cuotas.de - 1) : x.cuotas.monto });
      }
    });
    return r.sort((a, b) => a.vence.localeCompare(b.vence));
  }
  // Cobrar la cuota que sigue de un plan anual. No cambia la vigencia: el año ya quedó vigente con la primera.
  function registrarCuota(pagoId, medio, extra = {}) {
    const x = estado.pagos.find(y => y.id === pagoId);
    const c = x && cuotasPendientes(persona(x.personaId)).find(y => y.pago.id === pagoId);
    if (!c) throw new Error('Ese plan no posee cuotas pendientes.');
    const recibido = medio === 'Efectivo' && Number(extra.recibido) > 0 ? Number(extra.recibido) : null;
    if (recibido !== null && recibido < c.monto) throw new Error('Lo recibido es menos que el monto.');
    const pago = {
      id: nuevoId(), numero: siguienteNumero(), personaId: x.personaId, cuando: new Date().toISOString(), plan: 'cuota',
      origen: x.id, planOrigen: x.plan, cuota: c.cuota, de: c.de, vence: c.vence, modalidad: x.modalidad,
      precio: c.monto, total: c.monto, monto: c.monto, medio, motivoMonto: null, recibido, vuelto: recibido !== null ? recibido - c.monto : null,
      desde: x.desde, hasta: x.hasta, usuarioId: estado.turno.usuarioId, anulado: false,
    };
    estado.pagos.push(pago);
    guardar();
    return pago;
  }

  // Congelamiento del anual: una vez por cada anual pagado, hasta 30 días. Corre la fecha de vencimiento.
  function puedeCongelar(p) {
    const pl = plan(p.plan), x = pagoPlanActual(p);
    return !!(pl && pl.congelamiento && x && vigencia(p).estado === 'vigente' && !(p.congelado && p.congelado.pagoId === x.id));
  }
  function congelar(id, desde, dias) {
    const p = persona(id), pl = plan(p.plan);
    if (!puedeCongelar(p)) throw new Error('Este plan no posee congelamiento disponible.');
    dias = Math.round(Number(dias));
    if (!(dias >= 1 && dias <= pl.congelamiento)) throw new Error(`Se puede congelar de 1 a ${pl.congelamiento} días.`);
    const hoy = fechaISO(new Date());
    if (!desde || desde < hoy) desde = hoy;
    if (desde > p.vigenteHasta) throw new Error('Esa fecha es posterior al vencimiento del plan.');
    p.congelado = { desde, hasta: sumarDias(desde, dias - 1), dias, pagoId: pagoPlanActual(p).id, cuando: new Date().toISOString(), por: estado.turno.usuarioId };
    p.vigenteHasta = sumarDias(p.vigenteHasta, dias);
    evento('congelado', { personaId: id, texto: `Plan congelado ${dias} ${dias === 1 ? 'día' : 'días'}, del ${fechaCorta(desde)} al ${fechaCorta(p.congelado.hasta)}` });
    guardar();
    return p.congelado;
  }
  // Terminar antes: se devuelven los días que no usó (y si no usó ninguno, el congelamiento queda disponible).
  function terminarCongelamiento(id) {
    const p = persona(id), c = p.congelado, hoy = fechaISO(new Date());
    if (!c || c.hasta < hoy) return;
    const usados = c.desde > hoy ? 0 : diasEntre(c.desde, hoy);
    p.vigenteHasta = sumarDias(p.vigenteHasta, -(c.dias - usados));
    evento('congelado', { personaId: id, texto: `Terminó el congelamiento · usó ${usados} ${usados === 1 ? 'día' : 'días'}` });
    if (usados) { c.dias = usados; c.hasta = sumarDias(c.desde, usados - 1); } else p.congelado = null;
    guardar();
  }

  // Controles médicos incluidos: semestral 1 (al 3er mes), anual 2.
  function controlesDe(p) {
    const pl = plan(p.plan), x = pagoPlanActual(p);
    if (!pl || !pl.controles || !x) return null;
    const hechos = (p.controles || []).filter(c => c.pagoId === x.id);
    return { incluidos: pl.controles, hechos: hechos.length, ultimo: hechos[hechos.length - 1] || null, fecha: pl.controlMes ? sumarMeses(x.desde, pl.controlMes) : null };
  }
  function registrarControl(id) {
    const p = persona(id), c = controlesDe(p);
    if (!c || c.hechos >= c.incluidos) throw new Error('No le quedan controles médicos incluidos en su plan.');
    (p.controles = p.controles || []).push({ cuando: new Date().toISOString(), pagoId: pagoPlanActual(p).id, por: estado.turno.usuarioId });
    evento('control', { personaId: id, texto: `Control médico ${c.hechos + 1} de ${c.incluidos}` });
    guardar();
  }

  // Anular un pago no lo borra: queda marcado, con motivo, y la vigencia vuelve atrás.
  function anularPago(pagoId, motivo, autorizo) {
    const pago = estado.pagos.find(x => x.id === pagoId);
    if (!pago || pago.anulado) return;
    pago.anulado = true; pago.motivoAnulacion = motivo; pago.anuladoPor = estado.turno.usuarioId; pago.anulacionAutorizo = autorizo || null;
    const p = persona(pago.personaId);
    const vigentes = estado.pagos.filter(x => x.personaId === p.id && !x.anulado).sort((a, b) => a.cuando.localeCompare(b.cuando));
    if (pago.plan === 'cuota') { evento('pago-anulado', { personaId: p.id, texto: `Cuota de ${pesos(pago.monto)} anulada · ${motivo}`, autorizo }); guardar(); return; }
    p.vigenteHasta = null; p.ancla = null; p.mesesPagados = 0; p.plan = null;
    for (const x of vigentes) {
      if (x.plan === 'cuota' || (x.plan !== 'pase' && !plan(x.plan))) continue;
      if (x.plan === 'pase') { if (!p.vigenteHasta || p.vigenteHasta < x.hasta) p.vigenteHasta = x.hasta; continue; }
      p.modalidad = x.modalidad || p.modalidad;
      const diaPago = fechaISO(new Date(x.cuando));
      const sigue = p.ancla && p.vigenteHasta && p.vigenteHasta >= diaPago;
      p.ancla = sigue ? p.ancla : diaPago;
      p.mesesPagados = (sigue ? p.mesesPagados : 0) + plan(x.plan).meses;
      p.vigenteHasta = sumarDias(sumarMeses(p.ancla, p.mesesPagados), -1);
      p.plan = x.plan;
    }
    if (p.congelado && p.vigenteHasta && vigentes.some(x => x.id === p.congelado.pagoId)) p.vigenteHasta = sumarDias(p.vigenteHasta, p.congelado.dias);
    evento('pago-anulado', { personaId: p.id, texto: `Pago de ${pesos(pago.monto)} anulado · ${motivo}`, autorizo });
    guardar();
  }

  // ---------- Registro: corregir, anular, cargar desde la planilla ----------
  function corregirEstadia(id, entradaISO, salidaISO, motivo) {
    const e = estado.estadias.find(x => x.id === id);
    if (salidaISO && salidaISO <= entradaISO) throw new Error('La salida tiene que ser después de la entrada.');
    if (entradaISO > new Date().toISOString()) throw new Error('La entrada no puede quedar en el futuro.');
    e.correcciones.push({ cuando: new Date().toISOString(), usuarioId: estado.turno.usuarioId, motivo, antes: { entrada: e.entrada, salida: e.salida } });
    e.entrada = entradaISO;
    if (salidaISO) { e.salida = salidaISO; e.fin = 'normal'; e.salidaPor = e.salidaPor || estado.turno.usuarioId; }
    guardar();
  }

  function anularEstadia(id, motivo) {
    const e = estado.estadias.find(x => x.id === id);
    e.anulada = true; e.motivoAnulacion = motivo;
    e.correcciones.push({ cuando: new Date().toISOString(), usuarioId: estado.turno.usuarioId, motivo: 'Anulada · ' + motivo, antes: { entrada: e.entrada, salida: e.salida } });
    guardar();
  }

  // Paso 23: lo anotado en papel se carga con su hora real y queda marcado aparte.
  function cargarDespues(id, entradaISO, salidaISO) {
    if (salidaISO && salidaISO <= entradaISO) throw new Error('La salida tiene que ser después de la entrada.');
    const e = {
      id: nuevoId(), personaId: id, entrada: entradaISO, salida: salidaISO || null, fin: salidaISO ? 'normal' : 'sin-salida',
      entradaPor: estado.turno.usuarioId, salidaPor: salidaISO ? estado.turno.usuarioId : null, anulada: false,
      cargadaDespues: true, como: null, correcciones: [],
    };
    estado.estadias.push(e);
    guardar();
    return e;
  }

  // Pasos 19 y 20: recepción revisa el local y cierra lo que quede.
  // Hasta cuándo puede seguir abierta una visita: la hora de cierre del día en que entró (o el fin de la apertura a
  // mano, si entró con el gimnasio abierto a mano). Si entró después del cierre o un día sin horario, 3 horas (el aviso
  // de estadía larga) después de entrar.
  function limiteVisita(e) {
    const entrada = new Date(e.entrada), h = horarioLocal(entrada), m = estado.ajustes.apertura;
    let limite = h ? aLas(entrada, h[1]) : null;
    if (m && m.abierto && new Date(m.desde) <= entrada && entrada < new Date(m.hasta) && (!limite || new Date(m.hasta) > limite)) limite = new Date(m.hasta);
    if (!limite || limite <= entrada) limite = new Date(entrada.getTime() + estado.ajustes.horasAviso * HORA);
    return limite;
  }
  // Una hora después de ese límite, la visita se cierra sola como «sin salida», con la hora de cierre (26-11). Así no
  // quedan visitas de 30 horas cuando nadie marcó las salidas en Cierre del día. Devuelve cuántas cerró.
  function cerrarOlvidadas(ahora = new Date()) {
    const lista = abiertas().filter(e => limiteVisita(e).getTime() + HORA <= ahora.getTime());
    lista.forEach(e => { e.fin = 'sin-salida'; e.finCuando = limiteVisita(e).toISOString(); e.cierreSolo = true; });
    if (lista.length) guardar();
    return lista.length;
  }

  function cerrarLocal() {
    const ahora = new Date().toISOString();
    const lista = abiertas();
    lista.forEach(e => { e.salida = ahora; e.fin = 'cierre'; e.salidaPor = estado.turno.usuarioId; });
    evento('cierre', { texto: `Cierre del local · ${lista.length} ${lista.length === 1 ? 'estadía cerrada' : 'estadías cerradas'} por recepción` });
    guardar();
    return lista.length;
  }

  // Paso 21
  function resumenDia(fecha) {
    const local = estado.estadias.filter(e => !e.anulada && fechaISO(new Date(e.entrada)) === fecha);
    const porHora = {};
    local.forEach(e => { const h = new Date(e.entrada).getHours(); porHora[h] = (porHora[h] || 0) + 1; });
    const eventos = estado.eventos.filter(e => fechaISO(new Date(e.cuando)) === fecha);
    const pagos = estado.pagos.filter(p => !p.anulado && fechaISO(new Date(p.cuando)) === fecha);
    return {
      entradas: local.length,
      personas: new Set(local.map(e => e.personaId)).size,
      porHora,
      rechazos: eventos.filter(e => e.tipo === 'rechazo'),
      permisos: eventos.filter(e => e.tipo === 'permiso' || e.tipo === 'gracia'),
      sinSalida: estado.estadias.filter(e => !e.anulada && e.fin === 'sin-salida' && fechaISO(new Date(e.entrada)) === fecha),
      pases: pagos.filter(p => p.plan === 'pase').length,
      cobrado: pagos.reduce((s, p) => s + p.monto, 0),
    };
  }

  // ---------- Caja: lo cobrado por medio de pago y el cierre con el efectivo contado ----------
  function pagosEntre(desde, hasta) {
    return estado.pagos.filter(x => { const f = fechaISO(new Date(x.cuando)); return f >= desde && f <= hasta; });
  }
  function resumenCaja(fecha) {
    const pagos = pagosEntre(fecha, fecha);
    const validos = pagos.filter(x => !x.anulado);
    const porMedio = {};
    MEDIOS.forEach(m => { porMedio[m] = { cobros: 0, monto: 0 }; });
    validos.forEach(x => { const m = porMedio[x.medio] || (porMedio[x.medio] = { cobros: 0, monto: 0 }); m.cobros++; m.monto += x.monto; });
    const cierres = estado.cajas.filter(c => c.fecha === fecha).sort((a, b) => a.cuando.localeCompare(b.cuando));
    return { porMedio, cobros: validos.length, anulados: pagos.length - validos.length, total: validos.reduce((s, x) => s + x.monto, 0), cierres, ultimo: cierres[cierres.length - 1] || null };
  }
  // Cerrar caja: queda anotado lo que dice el sistema, el efectivo contado, la diferencia y su motivo.
  function cerrarCaja(fecha, contado, motivo) {
    const r = resumenCaja(fecha);
    if (contado === '' || contado == null || !(Number(contado) >= 0)) throw new Error('Escribe cuánto efectivo contaste.');
    contado = Number(contado);
    const diferencia = contado - r.porMedio.Efectivo.monto;
    motivo = String(motivo || '').trim();
    if (diferencia && !motivo) throw new Error('Hay diferencia: escribe el motivo.');
    const c = {
      id: nuevoId(), fecha, cuando: new Date().toISOString(), usuarioId: estado.turno.usuarioId,
      porMedio: JSON.parse(JSON.stringify(r.porMedio)), cobros: r.cobros, total: r.total,
      efectivo: r.porMedio.Efectivo.monto, contado, diferencia, motivo: motivo || null,
    };
    estado.cajas.push(c);
    evento('caja', { texto: `Cierre de caja · contado ${pesos(contado)} · ${diferencia ? `diferencia ${diferencia > 0 ? '+' : '−'}${pesos(Math.abs(diferencia))} · ${motivo}` : 'cuadra'}` });
    guardar();
    return c;
  }

  // Avisos de cobro por WhatsApp: queda anotado cuándo y quién avisó.
  function registrarAviso(personaId) {
    const a = { id: nuevoId(), personaId, cuando: new Date().toISOString(), usuarioId: estado.turno.usuarioId };
    estado.avisos.push(a);
    guardar();
    return a;
  }
  const ultimoAviso = personaId => estado.avisos.filter(a => a.personaId === personaId).sort((a, b) => b.cuando.localeCompare(a.cuando))[0] || null;

  // Paso 25: cada recepcionista con su clave. Punto 5: la clave del dueño autoriza lo fuera de regla.
  function entrarTurno(usuarioId, pin) {
    const u = usuario(usuarioId);
    if (!u || u.pin !== pin) return null;
    estado.turno = { usuarioId, desde: new Date().toISOString() };
    evento('turno', { texto: `${u.nombre} inició sesión` });
    guardar();
    return u;
  }
  function salirTurno() {
    if (estado.turno) evento('turno', { texto: `${usuario(estado.turno.usuarioId).nombre} cerró sesión` });
    estado.turno = null;
    guardar();
  }
  const claveDueno = pin => estado.usuarios.find(u => u.rol === 'dueno' && u.pin === pin) || null;

  // Mi cuenta: cada usuario cambia su foto, sus datos y su contraseña (4 números, que también es su clave
  // para autorizar si es el dueño). El usuario para entrar va sin tildes ni espacios y no se repite.
  const usuarioParaEntrar = texto => String(texto || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
  function editarUsuario(id, datos) {
    const u = usuario(id);
    const nombre = String(datos.nombre || '').trim();
    if (!nombre) throw new Error('Escribe el nombre.');
    const entra = usuarioParaEntrar(datos.usuario);
    if (!entra) throw new Error('Escribe el usuario para entrar (letras o números, sin tildes ni espacios).');
    const nombreDe = x => x.usuario || usuarioParaEntrar(String(x.nombre).split(' ')[0]);
    if (estado.usuarios.some(x => x.id !== id && nombreDe(x) === entra)) throw new Error(`El usuario «${entra}» ya lo usa otra persona.`);
    Object.assign(u, { nombre, usuario: entra, telefono: String(datos.telefono || '').trim(), correo: String(datos.correo || '').trim(), foto: datos.foto || null });
    evento('usuario', { texto: `${u.nombre} actualizó sus datos` });
    guardar();
    return u;
  }
  function cambiarClave(id, actual, nueva) {
    const u = usuario(id);
    if (u.pin !== actual) throw new Error('La contraseña actual no es correcta.');
    if (!/^\d{4}$/.test(nueva)) throw new Error('La nueva contraseña debe tener 4 dígitos.');
    if (nueva === actual) throw new Error('La nueva contraseña es igual a la actual.');
    u.pin = nueva;
    evento('usuario', { texto: `${u.nombre} cambió su contraseña` });
    guardar();
  }

  const api = window.Acceso = {
    cargar, guardar, usar, fusionar, crearVinculo, telefonoDe, porToken, ligarTelefono, desligarTelefono, marcarConTelefono, reemplazar, get estado() { return estado; }, get avisoCarga() { const a = avisoCarga; avisoCarga = null; return a; },
    persona, usuario, abiertas, abiertaDe, dentro, vigencia, plan, buscar, ultimaEstadia, evaluarEntrada, registrarEntrada,
    registrarSalida, deshacerEntrada, deshacerSalida, rechazar, inscribir, editarPersona, eliminarPersona, restaurarPersona, calcularPeriodo, registrarPago,
    anularPago, cerrarOlvidadas, limiteVisita, SALIDA_RAPIDA, corregirEstadia, anularEstadia, cargarDespues, cerrarLocal, resumenDia, entrarTurno, salirTurno, claveDueno, editarUsuario, cambiarClave,
    MEDIOS, precioDe, pagosEntre, resumenCaja, cerrarCaja, registrarAviso, ultimoAviso, ajustesAdvance,
    modalidad, nombreModalidad, horarioDe, horarioLocal, dentroDeHorario, textoHorario, modalidadHoy, pagoPlanActual,
    aperturaManual, abiertoPorHorario, localAbierto, planApertura, abrirCerrarLocal,
    precioExamen, esPrimerPlan, cuotasPendientes, registrarCuota, puedeCongelar, congelar, terminarCongelamiento, controlesDe, registrarControl,
    esCodigoQR, porQR, cambiarQR, decidirEscaneo, cerrarSinSalida,
    util: { fechaISO, sumarDias, sumarMeses, diasEntre, hhmm, fechaCorta, duracion, rutValido, formatoRut, limpiarRut, dvRut, sinTildes, pesos, pad, HORA },
  };
})();
