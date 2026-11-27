/* Pantallas de la maqueta. Todo lo que decide vive en reglas.js; acá solo se muestra y se pregunta. */
(function () {
  'use strict';

  const A = window.Acceso;
  const U = A.util;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hoy = () => U.fechaISO(new Date());
  const ahoraHHMM = () => U.hhmm(new Date().toISOString());

  const vista = {
    ruta: 'recepcion', q: '', sel: 0, fichaId: null, decision: null,
    registroFecha: hoy(), registroFiltro: 'todo', registroQ: '',
    registroMas: { planes: [], estado: [], por: [], desde: '', hasta: '' }, filtrosAbiertos: false,
    sociosFiltro: 'todos', sociosQ: '', socioId: null,
    pagosPeriodo: 'hoy', pagosDesde: '', pagosHasta: '', pagosQ: '', pagosSel: null,
    pagosMas: { medios: [], modalidades: [], planes: [], por: [] }, cajaRecontar: false,
  };

  // ---------- Piezas ----------
  const iniciales = n => { const p = String(n).trim().split(/\s+/); return ((p[0] || '')[0] + ((p[1] || '')[0] || '')).toUpperCase(); };
  const avatar = (p, clase = '') => `<span class="avatar ${clase}" aria-hidden="true">${p.foto ? `<img src="${esc(p.foto)}" alt="">` : esc(iniciales(p.nombre))}</span>`;
  const nombreUsuario = id => id === 'telefono' ? 'Su teléfono' : (A.usuario(id) || { nombre: 'Sin registro' }).nombre;
  const esHoy = iso => U.fechaISO(new Date(iso)) === hoy();
  const cuandoCorto = iso => {
    const f = U.fechaISO(new Date(iso));
    if (f === hoy()) return U.hhmm(iso);
    if (f === U.sumarDias(hoy(), -1)) return `ayer ${U.hhmm(iso)}`;
    return `${U.fechaCorta(f).slice(0, 5)} ${U.hhmm(iso)}`;
  };
  const largo = e => (Date.now() - new Date(e.entrada)) / U.HORA >= A.estado.ajustes.horasAviso;
  const lupa = '<svg class="lupa" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5"/></svg>';
  const fechaLarga = d => { const t = new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }).format(d); return t.charAt(0).toUpperCase() + t.slice(1); };

  // Plan con su modalidad: «Mensual · Diurno». Las modalidades (Full y Diurno) tienen su propio horario.
  const nombreMod = id => A.nombreModalidad(id || 'full');
  const planConModalidad = p => { const pl = A.plan(p.plan); return pl ? `${pl.nombre} · ${nombreMod(p.modalidad)}` : 'Plan'; };
  const congeladoHoy = p => p.congelado && p.congelado.desde <= hoy() && p.congelado.hasta >= hoy();
  function textoPlan(p) {
    const s = situacion(p), v = s.v;
    if (s.paseHoy) return '<span class="marca">Pase diario</span> vale solo hoy';
    if (s.clave === 'sin-plan') return '<span class="marca">Pase diario</span> paga cada vez que viene';
    if (v.estado === 'vencido') return `<span class="marca alerta">Vencido</span> venció el ${U.fechaCorta(v.hasta)} · hace ${v.vencido} ${v.vencido === 1 ? 'día' : 'días'}`;
    return `${esc(planConModalidad(p))} · hasta el ${U.fechaCorta(v.hasta)}${congeladoHoy(p) ? ` <span class="marca">Congelado hasta el ${U.fechaCorta(p.congelado.hasta)}</span>` : v.quedan <= 5 ? ` <span class="marca">Vence en ${v.quedan} ${v.quedan === 1 ? 'día' : 'días'}</span>` : ''}`;
  }
  function textoPlanCorto(p) {
    const s = situacion(p), v = s.v;
    if (s.paseHoy) return 'Pase de hoy';
    if (s.clave === 'sin-plan') return 'Pase diario';
    if (v.estado === 'vencido') return `<span class="marca alerta">Vencido</span>`;
    return v.quedan <= 5 ? `<span class="marca">Vence en ${v.quedan} d</span>` : 'Vigente';
  }

  // ---------- Ventanas ----------
  let anteriorFoco = null;
  let alCerrarVentana = null;
  function abrirVentana({ titulo, cuerpo, pie, alAbrir, alCerrar, ancho }) {
    anteriorFoco = document.activeElement;
    alCerrarVentana = alCerrar || null;
    $('#capa').innerHTML = `<div class="fondo-capa" data-fondo><div class="ventana" role="dialog" aria-modal="true" aria-labelledby="titulo-ventana" ${ancho ? `style="width:min(${ancho}px,100%)"` : ''}>
      <header><h2 id="titulo-ventana">${titulo}</h2><button class="cerrar-x" data-accion="cerrar-ventana" aria-label="Cerrar">×</button></header>
      <div class="cuerpo">${cuerpo}</div>${pie ? `<footer>${pie}</footer>` : ''}</div></div>`;
    const v = $('#capa .ventana');
    if (alAbrir) alAbrir(v);
    const primero = v.querySelector('[autofocus]') || v.querySelector('input,select,textarea,button:not(.cerrar-x)');
    if (primero) primero.focus();
  }
  function cerrarVentana() {
    if (alCerrarVentana) { try { alCerrarVentana(); } catch (_) { /* nada */ } }
    alCerrarVentana = null;
    $('#capa').innerHTML = '';
    if (anteriorFoco && document.body.contains(anteriorFoco)) anteriorFoco.focus();
  }
  const ventanaAbierta = () => !!$('#capa .ventana');

  // ---------- Avisos ----------
  // Ningún aviso dura más de 3 segundos (pedido del 26-11), tampoco los que traen «Deshacer».
  const DURACION_AVISO = 3000;
  function avisar(texto, deshacer) {
    const caja = $('#avisos');
    const el = document.createElement('div');
    el.className = 'aviso';
    el.innerHTML = `<span>${texto}</span>${deshacer ? '<button class="boton chico">Deshacer</button>' : ''}`;
    caja.appendChild(el);
    while (caja.children.length > 2) caja.firstChild.remove();
    const quitar = () => el.remove();
    const t = setTimeout(quitar, DURACION_AVISO);
    if (deshacer) el.querySelector('button').addEventListener('click', () => { clearTimeout(t); quitar(); deshacer(); });
  }

  // ---------- Entrar al turno ----------
  // Inicio de sesión con usuario y contraseña. El usuario es el primer nombre sin tildes (camila, diego, andrea)
  // y la contraseña es su clave de 4 dígitos.
  // Las otras vistas de entrada que se probaron quedaron archivadas en Documentos/Control de acceso - logins descartados.
  const ICONO = {
    ojo: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    ojoNo: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
    flecha: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    silueta: '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4"/><path d="M4 21c.6-4.2 3.9-6.5 8-6.5s7.4 2.3 8 6.5z"/></svg>',
  };

  // Fondo: el horizonte de la sala de pesas, en línea fina sobre el piso. De izquierda a derecha: banca plana,
  // rack con la barra cargada, mueble bajo de mancuernas (al centro, bajo para no pasar detrás del formulario),
  // trotadora y máquina de poleas. Dibujo en un lienzo de 1600 × 240; el piso es la línea de abajo.
  const PIEZAS_SALA = (() => {
    const r = (x, y, w, h, rx = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;
    // Mancuerna vista de lado, apoyada en y: dos cabezas y el mango.
    const mancuerna = (cx, y, alto, ancho) => r(cx - 11 - ancho, y - alto, ancho, alto, 1.5) + r(cx + 11, y - alto, ancho, alto, 1.5) + `<path d="M${cx - 11} ${y - alto / 2}h22"/>`;
    const arriba = [0, 1, 2, 3, 4, 5].map(i => mancuerna(668 + i * 54, 194, 14 + i * 3, 7 + i)).join('');
    const abajo = [0, 1, 2, 3, 4].map(i => mancuerna(690 + i * 60, 218, 10, 6)).join('');
    const pesas = [0, 1, 2, 3, 4, 5, 6].map(k => r(1430, 168 + k * 9, 48, 7, 1)).join('');
    // Banca, rack con barra, mancuernero, trotadora y máquina de poleas.
    return [
      [70, 230, `${r(70, 186, 160, 12, 3)}<path d="M92 198V238M208 198V238M80 238h24M196 238h24"/>`],
      [236, 484, `<path d="M300 238V72M420 238V72M300 72h120M286 238h28M406 238h28M290 168h20M410 168h20"/>
      ${r(296, 106, 10, 9, 1)}${r(414, 106, 10, 9, 1)}<path d="M236 112h248"/>
      ${r(256, 72, 10, 80)}${r(245, 82, 9, 60)}${r(268, 104, 5, 16, 1)}${r(454, 72, 10, 80)}${r(466, 82, 9, 60)}${r(447, 104, 5, 16, 1)}`],
      [624, 976, `<path d="M624 196h352M644 220h312M634 196v42M966 196v42M624 238h20M956 238h20"/>${arriba}${abajo}`],
      [1100, 1292, `<path d="M1100 222l192-10M1100 231l192-10M1100 222v9M1292 212v9M1112 230v8M1280 222v16"/>
      <path d="M1272 213l-20-91M1252 140h-66"/>${r(1224, 102, 54, 20, 3)}`],
      [1366, 1544, `<path d="M1380 238V72h150v166M1366 238h28M1516 238h28M1426 96v136M1482 96v136M1454 84v36M1416 120h76"/>
      ${r(1449, 74, 10, 10, 2)}${r(1410, 116, 8, 8, 2)}${r(1490, 116, 8, 8, 2)}${pesas}`]
    ];
  })();
  const SALA = PIEZAS_SALA.map(p => p[2]).join('');
  // Tres máquinas más, solo para la franja de escritorio cuando sobra espacio (mismo trazo, piso en y = 238):
  // bicicleta estática, pelota con pesas rusas y máquina de remo.
  const PIEZAS_EXTRA = (() => {
    const r = (x, y, w, h, rx = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;
    const rusa = (cx, s) => `<circle cx="${cx}" cy="${238 - s}" r="${s}"/><path d="M${cx - .55 * s} ${238 - 1.83 * s}v${-.45 * s}a${.55 * s} ${.42 * s} 0 0 1 ${1.1 * s} 0v${.45 * s}"/>`;
    return [
      [20, 166, `<circle cx="50" cy="196" r="32"/><circle cx="50" cy="196" r="6"/>
        <path d="M20 238h60M110 238h56M50 228v10M138 238l-34-74M50 196l54-32M104 164l10-50M50 164l14-66M64 98H36l-6 10"/>
        ${r(100, 106, 40, 9, 4)}<circle cx="119" cy="196" r="9"/><path d="M119 196l10 16M122 212h14"/>`],
      [6, 230, `<circle cx="50" cy="194" r="44"/><path d="M10 182q40 22 80 0"/>${rusa(128, 20)}${rusa(178, 16)}${rusa(218, 12)}`],
      [8, 308, `<circle cx="34" cy="198" r="26"/><circle cx="34" cy="198" r="6"/>
        <path d="M34 224v14M12 238h44M60 210H300M60 218H300M60 210v8M300 210v8M290 218v20M272 238h36M44 174l24-52"/>
        ${r(60, 106, 28, 18, 3)}${r(170, 198, 40, 10, 4)}<path d="M92 210l16-32h12l-16 32M66 196h22M88 188v16"/>`]
    ];
  })();
  // En el inicio de sesión: la sala una vez, a lo ancho de la pantalla.
  const HORIZONTE = `<svg viewBox="0 0 1600 240" preserveAspectRatio="xMidYMax slice"><path d="M-200 239H1800"/>${SALA}</svg>`;
  // En la franja de arriba del sistema: la sala dos veces (la segunda en espejo), más baja, y el piso de lado a lado.
  // Opción B (26-11): en pantallas de escritorio, una sola sala más grande, a la izquierda entre la hora y los datos.
  // 26-11: en pantalla ancha las máquinas se reparten a lo ancho y, si sobra espacio, aparecen la bicicleta, la pelota y
  // el remo; las que no caben se ocultan enteras (nunca se cortan). Si el espacio es angosto, la sala entera más chica.
  const pieza = ([x0, x1, dibujo]) => { const w = x1 - x0 + 12; return `<svg viewBox="${x0 - 6} 0 ${w} 240" preserveAspectRatio="xMidYMax meet" style="aspect-ratio:${w}/240">${dibujo}</svg>`; };
  const HORIZONTE_FRANJA_UNA = `<div class="una maquinas">${PIEZAS_SALA.concat(PIEZAS_EXTRA).map(pieza).join('')}</div>`
    + `<svg class="una entera" viewBox="0 0 1600 240" preserveAspectRatio="xMinYMax meet">${SALA}</svg>`;
  const HORIZONTE_FRANJA = `<svg class="doble" viewBox="0 0 3200 240" preserveAspectRatio="xMidYMax meet"><path d="M-9000 239H12200"/>${SALA}<g transform="translate(3200 0) scale(-1 1)">${SALA}</g></svg>`;
  const normalizar = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
  const usuarioDe = u => u.usuario || normalizar(String(u.nombre).split(' ')[0]);
  const buscarUsuario = texto => { const t = normalizar(texto); return A.estado.usuarios.find(u => usuarioDe(u) === t || normalizar(u.nombre) === t) || null; };

  function pantallaEntrar() {
    $('#app').innerHTML = `<main class="bloqueo" id="principal">
      <div class="bq-horizonte" aria-hidden="true">${HORIZONTE}</div>
      <header class="bq-arriba"><div class="bq-sello"><span class="sello-logo bq-logo" aria-hidden="true">${LOGO_GRANDE}</span><span class="bq-marca"><b>Advance <span>Salud</span></b><small>Santa Juana · Gimnasio</small></span></div>
        <div class="bq-hora"><b id="reloj-entrar" class="num">${ahoraHHMM()}</b><span>${fechaLarga(new Date())}</span></div></header>
      <div class="bq-centro">
        <span class="bq-avatar" aria-hidden="true">${ICONO.silueta}</span>
        <h1>Iniciar sesión</h1>
        <p class="bq-cargo">Escribe tu usuario y tu contraseña.</p>
        <form class="bq-form" id="form-entrar" novalidate>
          <div class="bq-campo"><label class="sr-only" for="bq-usuario">Usuario</label>
            <input id="bq-usuario" type="text" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="Usuario"></div>
          <div class="bq-campo con-boton"><label class="sr-only" for="bq-clave">Contraseña</label>
            <input id="bq-clave" type="password" autocomplete="current-password" placeholder="Contraseña">
            <button type="button" class="bq-ojo" title="Mostrar contraseña" aria-label="Mostrar contraseña">${ICONO.ojo}</button>
            <button type="submit" class="bq-entrar" title="Ingresar" aria-label="Ingresar">${ICONO.flecha}</button></div>
          <p class="bq-mayus">Bloq Mayús está activado</p>
          <p class="bq-aviso" role="alert"></p>
        </form>
      </div>
      <footer class="bq-pie"><span><i class="bq-vivo" aria-hidden="true"></i><span data-dentro>${A.dentro()} de ${A.estado.ajustes.aforo}</span> personas en el gimnasio</span>
        <span>${A.estado.usuarios.length === 1
          ? `Usuario de demostración: <code>${esc(usuarioDe(A.estado.usuarios[0]))}</code> · contraseña <code>${esc(A.estado.usuarios[0].pin)}</code>`
          : `Contraseñas de demostración: ${A.estado.usuarios.map(u => `${esc(usuarioDe(u))} <code>${esc(u.pin)}</code>`).join(' · ')}`}</span></footer>
    </main>`;
    conectarEntrada();
  }

  function conectarEntrada() {
    const form = $('#form-entrar'), usuario = $('#bq-usuario'), clave = $('#bq-clave');
    const aviso = form.querySelector('.bq-aviso'), mayus = form.querySelector('.bq-mayus'), ojo = form.querySelector('.bq-ojo');
    const fallar = (texto, campo) => {
      aviso.textContent = texto;
      form.classList.remove('sacudir'); void form.offsetWidth; form.classList.add('sacudir');
      campo.focus(); campo.select();
    };
    const revisarMayus = e => mayus.classList.toggle('visible', !!(e.getModifierState && e.getModifierState('CapsLock')));
    clave.addEventListener('keydown', revisarMayus);
    clave.addEventListener('keyup', revisarMayus);
    ojo.addEventListener('click', () => {
      const oculta = clave.type === 'password';
      clave.type = oculta ? 'text' : 'password';
      ojo.innerHTML = oculta ? ICONO.ojoNo : ICONO.ojo;
      const t = oculta ? 'Ocultar contraseña' : 'Mostrar contraseña';
      ojo.title = t; ojo.setAttribute('aria-label', t);
      clave.focus();
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!usuario.value.trim()) return fallar('Escribe tu usuario.', usuario);
      if (!clave.value) return fallar('Escribe tu contraseña.', clave);
      const u = buscarUsuario(usuario.value);
      const ok = u ? A.entrarTurno(u.id, clave.value) : null;
      if (!ok) return fallar('Usuario o contraseña incorrectos.', clave);
      entroAlTurno(ok);
    });
    // En pantallas táctiles no se abre el teclado solo: la persona toca el campo.
    if (!window.matchMedia('(pointer: coarse)').matches) usuario.focus();
  }

  function entroAlTurno(u) {
    vista.ruta = inicio();
    location.hash = '#' + vista.ruta;
    render();
    const largos = A.abiertas().filter(largo).length;
    avisar(`Hola, ${esc(u.nombre.split(' ')[0])}. Hay ${A.dentro()} ${A.dentro() === 1 ? 'persona' : 'personas'} dentro${largos ? ` y ${largos} ${largos === 1 ? 'lleva' : 'llevan'} más de ${A.estado.ajustes.horasAviso} horas` : ''}.`);
  }

  // ---------- Armazón ----------
  // Íconos del menú, en línea (heredan el color del texto). El logo es una barra con discos.
  const ICONOS_MENU = {
    recepcion: '<path d="M13 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5"/><path d="M3 12h11M10 8l4 4-4 4"/>',
    socios: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.5c2 .7 3 2.6 3 5.5"/>',
    registro: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    pagos: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
    cierre: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    candado: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    filtro: '<path d="M4 5h16l-6.2 7.4V19l-3.6-1.8v-4.8z"/>',
    salir: '<path d="M14 4H6.5A1.5 1.5 0 0 0 5 5.5v13A1.5 1.5 0 0 0 6.5 20H14M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.01"/>',
    bajar: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
    comprobante: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
    ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    rechazo: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
    regla: '<path d="M12 3l8 4v5c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V7z"/><path d="M12 8v5M12 16.5v.01"/>',
    whatsapp: '<path d="M20 11.5a8 8 0 0 1-11.7 7.1L4 20l1.4-4.1A8 8 0 1 1 20 11.5z"/><path d="M9.2 9.3c.4 2 2.5 4.1 4.5 4.5l1-1 1.6.7"/>',
    correo: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/>',
    reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    planes: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    flecha: '<path d="M7 10l5 5 5-5"/>',
  };
  const icono = k => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${ICONOS_MENU[k]}</svg>`;
  const logo = () => `<span class="logo" aria-hidden="true"><img src="img/isotipo.png" alt=""></span>`;
  // Logo del gimnasio (Advance Salud · Santa Juana, del paquete «Entrega Cliente»): el isotipo de las tres figuras
  // en el cuadro del menú, en el inicio de sesión y en la barra del celular. Archivos en img/.
  const LOGO_GRANDE = '<img src="img/isotipo.png" alt="" draggable="false">';
  const LOGO_COMPROBANTE = () => new URL('img/logo-horizontal-negro.png', location.href).href;

  // Estado del local en vivo, bajo el logo: abierto (verde), por cerrar en la última hora (ámbar) o cerrado.
  // Dos líneas cortas para que quepa en el menú angosto. Usa el horario Full de hoy (Ajustes); se actualiza con el reloj.
  function estadoLocalHtml() {
    const h = A.horarioLocal(), ahora = ahoraHHMM();
    const min = t => { const [hh, m] = String(t).split(':').map(Number); return hh * 60 + m; };
    const manana = A.horarioLocal(new Date(Date.now() + 86400000));
    const m = A.aperturaManual();
    if (m) {
      const faltaM = Math.round((new Date(m.hasta) - Date.now()) / 60000);
      const [c, t] = !m.abierto ? ['cerrado', 'Cerrado'] : faltaM <= 60 ? ['por-cerrar', 'Por cerrar'] : ['abierto', 'Abierto'];
      return `<span class="sello-estado ${c} a-mano" id="estado-local"><b><i aria-hidden="true"></i>${t}</b><small>manual</small></span>`;
    }
    const abierto = !!h && ahora >= h[0] && ahora < h[1];
    const faltan = abierto ? min(h[1]) - min(ahora) : 0;
    const [clase, texto, detalle] = !abierto ? ['cerrado', 'Cerrado', h && ahora < h[0] ? `abre ${h[0]}` : manana ? `mañana ${manana[0]}` : 'mañana no abre']
      : faltan <= 60 ? ['por-cerrar', 'Por cerrar', `en ${faltan} min`]
      : ['abierto', 'Abierto', `hasta ${h[1]}`];
    return `<span class="sello-estado ${clase}" id="estado-local"><b><i aria-hidden="true"></i>${texto}</b><small class="num">${esc(detalle)}</small></span>`;
  }

  // Secciones bloqueadas por ahora: se ven en el menú con un candado, pero no se puede entrar.
  // Para volver a abrir una, basta con sacarla de esta lista.
  const BLOQUEADAS = [];
  const abierta = r => !BLOQUEADAS.includes(r);
  // Donde se llega al entrar o con una dirección que no existe: la primera sección del menú que no está bloqueada.
  const inicio = () => ['recepcion', 'socios', 'registro', 'pagos', 'planes', 'cierre', 'ajustes'].find(abierta) || 'ajustes';

  function menu() {
    const est = A.estado;
    const items = [['recepcion', 'Recepción'], ['socios', 'Socios'], ['registro', 'Registro'], ['pagos', 'Pagos'], ['planes', 'Planes'], ['cierre', 'Cierre del día'], ['ajustes', 'Ajustes']];
    const largos = A.abiertas().filter(largo).length;
    const u = A.usuario(est.turno.usuarioId);
    const rol = u.rol === 'dueno' ? 'Superusuario' : 'Recepción';
    // Menú angosto: el logo en un cuadro, cada sección con el ícono sobre el nombre y, abajo, quién está usando el
    // sistema: un botón que despliega «Editar cuenta» y «Cerrar sesión».
    // El aforo no va aquí: se ve grande en la franja de arriba.
    return `<nav class="menu" id="menu-principal" aria-label="Secciones">
      <button class="sello" data-accion="abrir-cerrar-local" title="${A.localAbierto() ? 'Cerrar el gimnasio' : 'Abrir el gimnasio'} · pide la clave del administrador"><span class="sello-logo">${LOGO_GRANDE}</span><span class="sr-only">${A.localAbierto() ? 'Cerrar el gimnasio' : 'Abrir el gimnasio'}</span>${estadoLocalHtml()}</button>
      ${items.map(([r, t]) => BLOQUEADAS.includes(r) ? `<button class="menu-bloqueado" data-accion="seccion-bloqueada" data-t="${t}" aria-disabled="true" title="${t}: bloqueado por ahora">${icono(r)}<span>${t}</span><i class="candado" aria-hidden="true">${icono('candado')}</i></button>` : `<a href="#${r}" ${vista.ruta === r ? 'aria-current="page"' : ''}>${icono(r)}<span>${t}</span>${r === 'recepcion' && largos ? `<span class="marca alerta num" aria-label="${largos} con más de ${est.ajustes.horasAviso} horas">${largos}</span>` : ''}</a>`).join('')}
      <div class="pie">
        <button class="persona-turno" data-accion="menu-cuenta" aria-haspopup="menu" aria-expanded="${$('#menu-cuenta') ? 'true' : 'false'}" title="Tu cuenta: editar o cerrar sesión">${avatar(u)}<b>${esc(u.nombre)}${icono('flecha')}</b><small>${rol}</small><small class="num">desde ${U.hhmm(est.turno.desde)}</small></button>
      </div>
    </nav>`;
  }

  const TITULOS = { recepcion: 'Recepción', socios: 'Socios', registro: 'Registro', pagos: 'Pagos', planes: 'Planes', cierre: 'Cierre del día', ajustes: 'Ajustes' };
  function barraMovil() {
    return `<header class="barra-movil">${logo()}<b>${TITULOS[vista.ruta] || ''}</b>
      <button class="boton secundario chico" data-accion="menu" aria-expanded="${!!vista.menuAbierto}" aria-controls="menu-principal">Menú</button></header>`;
  }
  // Franja de arriba, como el inicio de sesión: la hora, cuánta gente hay dentro y el horizonte de máquinas.
  function franja() {
    const aj = A.estado.ajustes;
    const d = A.dentro(), largos = A.abiertas().filter(largo).length;
    return `<header class="franja" id="franja">
      <div class="franja-hora"><b id="reloj-franja" class="num">${ahoraHHMM()}</b><span>${fechaLarga(new Date())}</span></div>
      <dl class="franja-datos">
        <div><dt>Dentro ahora</dt><dd><b class="num">${d} de ${aj.aforo}</b><span class="franja-barra" aria-hidden="true"><i style="width:${Math.min(100, d / aj.aforo * 100)}%"></i></span></dd></div>
        <div class="franja-largos"><dt>Más de ${aj.horasAviso} h dentro</dt><dd><b class="num ${largos ? 'franja-alerta' : ''}">${largos ? `${largos} ${largos === 1 ? 'persona' : 'personas'}` : 'Nadie'}</b></dd></div>
        <div class="franja-horario"><dt>Horario de hoy</dt><dd><b class="num">${(h => h ? `${h[0]} a ${h[1]}` : 'Cerrado')(A.horarioLocal())}</b></dd></div>
      </dl>
      <div class="franja-horizonte" aria-hidden="true">${HORIZONTE_FRANJA_UNA}${HORIZONTE_FRANJA}</div>
    </header>`;
  }
  function refrescarFranja() { const f = $('#franja'); if (f) f.outerHTML = franja(); }

  function abrirMenu(abrir) {
    vista.menuAbierto = abrir;
    const a = $('.armazon'); if (a) a.classList.toggle('menu-abierto', abrir);
    const b = $('.barra-movil [data-accion=menu]'); if (b) b.setAttribute('aria-expanded', String(abrir));
    if (abrir) { const l = $('#menu-principal a'); if (l) l.focus(); } else if (b) b.focus();
  }

  function render() {
    cerrarMenuCuenta(); cerrarLeyenda();
    // Un turno abierto con un usuario que ya no existe (por ejemplo, de antes de cambiar los usuarios) se cierra.
    if (A.estado.turno && !A.usuario(A.estado.turno.usuarioId)) A.estado.turno = null;
    if (!A.estado.turno) { pantallaEntrar(); return; }
    const paginas = { recepcion: pRecepcion, socios: pSocios, registro: pRegistro, pagos: pPagos, planes: pPlanes, cierre: pCierre, ajustes: pAjustes };
    // Una dirección que ya no existe (#emergencia o #escanear, que se quitaron) lleva a Recepción.
    if (!paginas[vista.ruta]) { vista.ruta = inicio(); history.replaceState(null, '', '#' + vista.ruta); }
    if (!abierta(vista.ruta)) { avisar(`La sección ${TITULOS[vista.ruta]} está bloqueada por ahora.`); vista.ruta = inicio(); history.replaceState(null, '', '#' + vista.ruta); }
    const pagina = paginas[vista.ruta];
    vista.llego = vista.rutaPintada !== vista.ruta; vista.rutaPintada = vista.ruta;
    // La cámara y lo pendiente de un QR viven en Recepción: al salir de ahí, se apaga y se anota.
    if (vista.ruta !== 'recepcion') { apagarCamara(); anotarPendienteQR(); }
    $('#app').innerHTML = `<div class="armazon ${vista.menuAbierto ? 'menu-abierto' : ''}">${barraMovil()}${menu()}<div class="velo" data-accion="cerrar-menu" aria-hidden="true"></div><main id="principal" class="contenido" tabindex="-1">${franja()}${pagina()}</main></div>`;
    if (vista.ruta === 'recepcion') { conectarBuscador(); conectarCamara(); }
    if (vista.ruta === 'planes') { conectarCarruselPlanes(); if (vista.llego) contarPrecios(); }
    if (vista.ruta === 'ajustes') { conectarPestanasAjustes(); conectarHorariosAjustes(); }
    if (vista.ruta === 'socios') vigilarAltoSocios();
  }
  function refrescarMenu() { const m = $('.menu'); if (m) m.outerHTML = menu(); refrescarFranja(); }

  // ---------- Recepción ----------
  function pRecepcion() {
    return `<div class="encabezado"><div><h1>Recepción</h1><p class="suave">Busca a la persona o pasa su QR.</p></div>
      <div class="acciones"><button class="boton secundario boton-info" data-accion="leyenda-iconos" aria-haspopup="dialog" aria-expanded="false" title="Qué significa cada ícono" aria-label="Qué significa cada ícono">${icono('info')}</button><button class="boton" data-accion="inscribir">Inscribir socio</button><button class="boton secundario" data-accion="pase">Pase diario</button></div></div>
      <div class="recepcion">
        <section aria-label="Atender a quien llega">
          ${barraMeson()}
          <div id="zona">${zona()}</div>
        </section>
        <aside class="tarjeta dentro" id="dentro" aria-label="Quién está dentro">${dentroHtml()}</aside>
      </div>`;
  }

  function zona() {
    if (vista.fichaId) return ficha(A.persona(vista.fichaId));
    if (vista.q.trim()) return resultados();
    return `${vista.resultadoQR ? resultadoQRHtml() : ''}${ultimosMovimientos()}`;
  }
  function refrescarZona() { const z = $('#zona'); if (z) z.innerHTML = zona(); }
  function refrescarDentro() { const d = $('#dentro'); if (d) d.innerHTML = dentroHtml(); refrescarMenu(); }

  function resultados() {
    const lista = A.buscar(vista.q);
    if (!lista.length) {
      return `<div class="tarjeta"><div class="vacio"><p style="color:var(--texto);font-weight:700;font-size:17px">No hay nadie con «${esc(vista.q)}».</p>
        <p style="margin-top:4px">Si es su primera vez, inscríbelo o dale un pase diario con lo que ya escribiste.</p>
        <div class="acciones" style="justify-content:center;margin-top:16px"><button class="boton" data-accion="inscribir" data-con-busqueda="1">Inscribir socio</button><button class="boton secundario" data-accion="pase" data-con-busqueda="1">Pase diario</button></div></div></div>`;
    }
    vista.sel = Math.min(vista.sel, lista.length - 1);
    return `<div class="tarjeta"><ul class="resultados" role="listbox" aria-label="Resultados">${lista.map((p, i) => {
      const ab = A.abiertaDe(p.id);
      return `<li><button role="option" data-accion="abrir" data-id="${p.id}" aria-selected="${i === vista.sel}">${avatar(p)}<span><b>${esc(p.nombre)}</b><small class="suave">${esc(p.rut)}${ab ? ` · dentro desde ${cuandoCorto(ab.entrada)}` : ''}</small></span><span>${textoPlanCorto(p)}</span></button></li>`;
    }).join('')}</ul></div>`;
  }

  // Movimientos de hoy como tabla compacta: hora (con un punto de color), persona, qué pasó, un detalle corto y
  // quién lo registró. Azul entró, gris salió, rojo no entró, ámbar lo que pasó fuera de regla. El nombre abre la ficha.
  // Marca de cada fila de «Movimientos de hoy» (opción B del 26-11): entró (flecha hacia la puerta), salió (flecha
  // hacia afuera), no entró (✕) y pasó con permiso o fuera de regla (escudo con «!»). Los círculos de antes quedaron en
  // vistas descartadas.
  const ICONO_MOV = {
    entrada: '<svg viewBox="0 0 24 24"><path d="M13 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5"/><path d="M3 12h11M10 8l4 4-4 4"/></svg>',
    salida: '<svg viewBox="0 0 24 24"><path d="M11 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5"/><path d="M10 12h11M17 8l4 4-4 4"/></svg>',
    alerta: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>',
    regla: '<svg viewBox="0 0 24 24"><path d="M12 3l8 4v5c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V7z"/><path d="M12 8v5M12 16.5v.01"/></svg>',
  };
  function ultimosMovimientos() {
    const est = A.estado;
    const filas = [];
    const planCorto = p => {
      if (!p) return '';
      const i = vigenciaInfo(p), pl = A.plan(p.plan);
      return i.tipo === 'barra' ? `${esc(pl ? pl.nombre : 'Plan')} · quedan <span class="num">${i.quedan}</span> d` : esc(i.texto);
    };
    est.estadias.filter(e => !e.anulada).forEach(e => {
      const p = A.persona(e.personaId);
      if (esHoy(e.entrada)) filas.push({ t: e.entrada, p, tipo: 'entrada', mov: 'Entró', por: e.entradaPor,
        detalle: [planCorto(p), e.via === 'telefono' ? 'con su teléfono' : e.cargadaDespues ? 'cargada de la planilla' : ''].filter(Boolean).join(' · ') });
      if (e.salida && esHoy(e.salida) && (e.fin === 'normal' || e.fin === 'cierre')) filas.push({ t: e.salida, p, tipo: 'salida', mov: e.fin === 'cierre' ? 'Cerrada al cierre' : 'Salió', por: e.salidaPor,
        detalle: `estuvo ${U.duracion(new Date(e.salida) - new Date(e.entrada))}` });
    });
    // «regla» (ámbar) y no «aviso»: la clase .aviso es la de los avisos flotantes.
    const eventos = { rechazo: ['alerta', 'No entró'], permiso: ['regla', 'Pasó con permiso'], gracia: ['regla', 'Días de gracia'], 'sin-entrada': ['regla', 'Salida sin entrada'], eliminado: ['salida', 'Socio eliminado'], restaurado: ['entrada', 'Socio restaurado'] };
    est.eventos.filter(e => esHoy(e.cuando) && eventos[e.tipo]).forEach(e => {
      const texto = e.tipo === 'sin-entrada' ? 'no tenía la entrada marcada' : e.tipo === 'eliminado' ? String(e.texto || '').replace(/^Socio eliminado( · )?/, '') : e.tipo === 'restaurado' ? 'su QR vuelve a servir' : (e.texto || '');
      filas.push({ t: e.cuando, p: e.personaId && A.persona(e.personaId), tipo: eventos[e.tipo][0], mov: eventos[e.tipo][1], detalle: esc(texto), por: e.usuarioId });
    });
    filas.sort((a, b) => b.t.localeCompare(a.t));
    const persona = p => !p ? '<span class="suave">Alguien sin registrar</span>'
      : p.eliminado ? `<b>${esc(p.nombre)}</b>` : `<button class="mov-nombre" data-accion="abrir" data-id="${p.id}">${esc(p.nombre)}</button>`;
    return `<div class="tarjeta"><header><h2>Movimientos de hoy</h2><a class="enlace" href="#registro">Ver el registro</a></header>
      ${filas.length ? `<table class="tabla-mov"><thead><tr><th>Hora</th><th>Persona</th><th>Movimiento</th><th class="tm-detalle">Detalle</th><th class="tm-por">Registró</th></tr></thead><tbody>
        ${filas.slice(0, 10).map(f => `<tr class="tm ${f.tipo}"><td class="tm-hora"><span class="tm-punto" aria-hidden="true">${ICONO_MOV[f.tipo] || ''}</span><span class="num">${U.hhmm(f.t)}</span></td>
          <td class="tm-persona">${persona(f.p)}${f.detalle ? `<span class="tm-detalle-movil">${f.detalle}</span>` : ''}</td><td class="tm-mov">${f.mov}</td>
          <td class="tm-detalle">${f.detalle || '<span class="suave">—</span>'}</td><td class="tm-por">${esc(nombreUsuario(f.por))}</td></tr>`).join('')}</tbody></table>
        ${filas.length > 10 ? `<p class="tm-pie">Los últimos 10 de <span class="num">${filas.length}</span> movimientos de hoy · <a class="enlace" href="#registro">ver todos en Registro</a></p>` : ''}`
        : '<p class="vacio">Todavía no hay movimientos hoy.</p>'}</div>`;
  }

  // Dentro ahora (opción D): grilla de fotos cuadradas, como la foto del resultado del QR, sin aros. Quien lleva
  // más de las horas del aviso tiene el borde y el tiempo en rojo; quien acaba de entrar con su QR queda marcado
  // en azul mientras se ve su resultado. Los más nuevos primero. Tocar una foto marca la salida.
  function dentroHtml() {
    const est = A.estado, aj = est.ajustes;
    const lista = A.abiertas().sort((a, b) => b.entrada.localeCompare(a.entrada));
    const d = lista.length, af = aj.aforo;
    const largos = lista.filter(largo).length;
    const recien = vista.resultadoQR && ['entrada', 'reciente'].includes(vista.resultadoQR.tipo) ? vista.resultadoQR.p.id : null;
    const corto = n => { const t = String(n).trim().split(/\s+/); return t.length > 1 ? `${t[0]} ${t[1][0]}.` : t[0]; };
    return `<header><div><h2>Dentro ahora</h2><p class="suave"><span class="num">${d}</span> de <span class="num">${af}</span> · ${d >= af ? 'lleno' : `quedan <span class="num">${af - d}</span>`}</p></div></header>
      <div style="padding:0 20px"><div class="barra" aria-hidden="true"><i style="width:${Math.min(100, d / af * 100)}%"></i></div></div>
      ${d ? `<ul class="caras">${lista.map(e => {
        const p = A.persona(e.personaId), l = largo(e), nuevo = p.id === recien;
        const ayuda = `${p.nombre} · dentro desde ${cuandoCorto(e.entrada)}${e.via === 'telefono' ? ' · con su teléfono' : ''}${nuevo ? ' · recién entró con su QR' : ''}`;
        return `<li class="cara ${l ? 'largo' : ''} ${nuevo ? 'recien' : ''}"><button data-accion="salida" data-id="${p.id}" title="${esc(ayuda)}" aria-label="Registrar salida de ${esc(ayuda)}${l ? `, lleva más de ${aj.horasAviso} horas` : ''}">
          ${avatar(p, 'cara-foto')}<b>${esc(corto(p.nombre))}</b><span class="cara-tiempo num">${hmm(Date.now() - new Date(e.entrada))}</span><span class="cara-salida">Salida</span></button></li>`;
      }).join('')}</ul>
      <div class="dentro-pie">${largos ? `<span class="sis-rojo"><span class="num">${largos}</span> con más de <span class="num">${aj.horasAviso}</span> h</span>` : `<span>Nadie lleva más de <span class="num">${aj.horasAviso}</span> h</span>`}<span>Toca una foto para registrar la salida</span></div>` : '<p class="vacio">No hay nadie dentro.</p>'}`;
  }

  function ficha(p) {
    const est = A.estado;
    const ab = A.abiertaDe(p.id);
    const ult = A.ultimaEstadia(p.id);
    let enGym = 'Fuera';
    if (ab) enGym = largo(ab) ? `<span class="marca alerta">Más de ${est.ajustes.horasAviso} h</span> desde ${cuandoCorto(ab.entrada)}` : `Dentro desde ${U.hhmm(ab.entrada)} · ${U.duracion(Date.now() - new Date(ab.entrada))}`;
    const emerg = p.emergencia && p.emergencia.nombre ? `${esc(p.emergencia.nombre)} · ${esc(p.emergencia.telefono)}` : '<span class="suave">Sin contacto</span>';
    return `<div class="tarjeta" aria-live="polite">
      <div class="ficha">
        ${avatar(p, 'grande')}
        <div>
          <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start">
            <div><h2>${esc(p.nombre)}</h2><p class="suave" style="margin-top:4px">${esc(p.rut)} · ${esc(p.telefono)}</p></div>
            <button class="boton secundario chico" data-accion="cerrar-ficha">Volver <kbd>Esc</kbd></button>
          </div>
          <dl class="datos">
            <dt>Plan</dt><dd>${textoPlan(p)}</dd>
            <dt>En el gimnasio</dt><dd>${enGym}</dd>
            <dt>Aforo</dt><dd class="num">${A.dentro()} de ${est.ajustes.aforo}</dd>
            <dt>Último ingreso</dt><dd>${ult ? `${U.fechaCorta(U.fechaISO(new Date(ult.entrada)))} · ${U.hhmm(ult.entrada)}` : '<span class="suave">Nunca ha venido</span>'}</dd>
            <dt>Emergencia</dt><dd>${emerg}</dd>
            <dt>Su teléfono</dt><dd>${A.telefonoDe(p.id) ? `Ligado desde el ${U.fechaCorta(U.fechaISO(new Date(A.telefonoDe(p.id).creado)))}` : '<span class="suave">Sin ligar</span>'}</dd>
          </dl>
          <div class="botones-ficha">
            <button class="boton grande" data-accion="entrada" data-id="${p.id}">Entrada <kbd>F9</kbd></button>
            <button class="boton secundario grande" data-accion="salida" data-id="${p.id}">Salida <kbd>F10</kbd></button>
          </div>
          <div class="otras">
            <button class="enlace" data-accion="no-es" data-id="${p.id}">No es la persona de la foto</button>
            <button class="enlace" data-accion="pagar" data-id="${p.id}">Registrar pago</button>
            <button class="enlace" data-accion="ligar" data-id="${p.id}">${A.telefonoDe(p.id) ? 'Ligar otro teléfono' : 'Ligar su teléfono'}</button>
            <button class="enlace" data-accion="ver-qr" data-id="${p.id}">Ver su QR</button>
            ${p.plan ? `<button class="enlace" data-accion="ver-socio" data-id="${p.id}">Ver pagos y visitas</button>` : ''}
          </div>
        </div>
      </div>
      ${vista.decision && vista.decision.personaId === p.id ? decisionHtml(p) : ''}
    </div>`;
  }

  function decisionHtml(p) {
    const d = vista.decision;
    const notaVieja = d.antigua ? `<p class="suave" style="margin-top:6px">Su entrada del ${U.fechaCorta(U.fechaISO(new Date(d.antigua.entrada)))} a las ${U.hhmm(d.antigua.entrada)} sigue abierta: al entrar quedará como «sin salida».</p>` : '';
    const clave = `<button class="boton secundario" data-accion="clave-dueno" data-id="${p.id}">Pasar con clave del administrador</button>`;
    const noEntra = `<button class="boton secundario" data-accion="no-entra" data-id="${p.id}">No entra</button>`;
    let h = '';
    if (d.tipo === 'duplicado') h = `<h3>Ya entró a las ${U.hhmm(d.desde)}</h3><p>No se registró otra entrada.</p><div class="acciones"><button class="boton" data-accion="salida" data-id="${p.id}">Registrar su salida</button><button class="boton secundario" data-accion="listo">Listo</button></div>`;
    if (d.tipo === 'vencido') {
      const v = d.vigencia;
      h = `<h3>Su plan venció el ${U.fechaCorta(v.hasta)}</h3><p>Hace ${v.vencido} ${v.vencido === 1 ? 'día' : 'días'}. Sin pago no entra: renueva su plan o pide la clave del administrador.</p>${notaVieja}
        <div class="acciones"><button class="boton" data-accion="renovar" data-id="${p.id}">Renovar y dar entrada</button>${clave}${noEntra}</div>`;
    }
    if (d.tipo === 'sin-plan') h = `<h3>Viene con pase diario</h3><p>No posee plan: para entrar paga el pase de hoy, o inscríbelo con un plan.</p>${notaVieja}
        <div class="acciones"><button class="boton" data-accion="pase-de" data-id="${p.id}">Cobrar pase diario y dar entrada</button><button class="boton secundario" data-accion="renovar" data-id="${p.id}">Cobrar un plan</button>${clave}${noEntra}</div>`;
    // Fuera del horario de su modalidad: si el horario Full está abierto, puede entrar hoy con un pase Full.
    if (d.tipo === 'horario') {
      const fullAbierto = d.modalidad !== 'full' && A.dentroDeHorario('full');
      h = !fullAbierto
        ? (A.aperturaManual() && !A.aperturaManual().abierto
          ? `<h3>El gimnasio está cerrado</h3><p>Se cerró manualmente a las ${U.hhmm(A.aperturaManual().desde)}. Para dejarlo pasar se necesita la clave del administrador, o abrir el gimnasio desde el logo del menú.</p>${notaVieja}`
          : `<h3>El gimnasio está cerrado a esta hora</h3><p>Horario: ${esc(A.textoHorario('full'))}. Fuera de ese horario solo entra con la clave del administrador.</p>${notaVieja}`)
          + `
          <div class="acciones">${clave}${noEntra}</div>`
        : `<h3>Fuera de su horario · ${esc(nombreMod(d.modalidad))}</h3><p>Su plan ${esc(nombreMod(d.modalidad))} es de ${esc(A.textoHorario(d.modalidad))}.${fullAbierto ? ` Hoy puede entrar pagando el pase Full (${U.pesos(A.precioDe('pase', 'full'))}).` : ''}</p>${notaVieja}
          <div class="acciones">${fullAbierto ? `<button class="boton" data-accion="pase-full" data-id="${p.id}">Cobrar pase Full y dar entrada</button>` : ''}${clave}${noEntra}</div>`;
    }
    if (d.tipo === 'congelado') h = `<h3>Su plan está congelado hasta el ${U.fechaCorta(d.congelado.hasta)}</h3><p>Si vuelve antes, se termina el congelamiento y se le devuelven los días que no usó.</p>${notaVieja}
        <div class="acciones"><button class="boton" data-accion="descongelar-entrar" data-id="${p.id}">Terminar congelamiento y dar entrada</button>${noEntra}</div>`;
    if (d.tipo === 'aforo') h = `<h3>El gimnasio está lleno · ${d.dentro} de ${d.aforo}</h3><p>Puede esperar a que alguien salga y volver a marcar.</p>${notaVieja}
        <div class="acciones"><button class="boton" data-accion="espera">Que espere</button>${clave}</div>`;
    if (d.tipo === 'sin-entrada') h = `<h3>No tenía una entrada registrada</h3><p>Quedó anotado que entró sin marcar. No se inventó ninguna hora.</p><div class="acciones"><button class="boton" data-accion="listo">Listo</button></div>`;
    const qr = vista.pendienteQR && vista.pendienteQR.p.id === p.id
      ? `<p class="decision-qr">Pasó su QR a las <span class="num">${U.hhmm(vista.pendienteQR.t)}</span>. Si lo dejas sin resolver, queda anotado que no entró.</p>` : '';
    return `<div class="decision" role="alert">${qr}${h}</div>`;
  }

  function conectarBuscador() {
    const q = $('#q');
    if (!q) return;
    q.addEventListener('input', () => { vista.q = q.value; vista.sel = 0; vista.fichaId = null; vista.decision = null; refrescarZona(); });
    q.addEventListener('keydown', e => {
      const n = A.buscar(vista.q).length;
      if (e.key === 'ArrowDown' && n) { e.preventDefault(); vista.sel = (vista.sel + 1) % n; refrescarZona(); }
      if (e.key === 'ArrowUp' && n) { e.preventDefault(); vista.sel = (vista.sel - 1 + n) % n; refrescarZona(); }
      if (e.key === 'Enter' && A.esCodigoQR(q.value)) { e.preventDefault(); mostrarEscaneo(procesarCodigo(q.value, 'lector')); return; }
      if (e.key === 'Enter' && n && !vista.fichaId) { e.preventDefault(); abrirFicha(A.buscar(vista.q)[vista.sel].id); }
    });
    if (!vista.fichaId) q.focus();
  }

  function abrirFicha(id) {
    vista.fichaId = id; vista.decision = null;
    // Desde otra sección: se dibuja Recepción aquí mismo (antes la dirección cambiaba pero la pantalla no).
    if (vista.ruta !== 'recepcion' || location.hash !== '#recepcion') {
      vista.ruta = 'recepcion';
      if (location.hash !== '#recepcion') location.hash = '#recepcion';
      render(); window.scrollTo(0, 0);
      const b = $('#zona [data-accion=entrada]'); if (b) b.focus();
      return;
    }
    refrescarZona();
    const b = $('#zona [data-accion=entrada]');
    if (b) b.focus();
  }
  function limpiarRecepcion() {
    anotarPendienteQR();
    vista.fichaId = null; vista.decision = null; vista.q = ''; vista.sel = 0; vista.resultadoQR = null;
    if (vista.ruta !== 'recepcion') { render(); return; }
    const q = $('#q'); if (q) q.value = '';
    refrescarZona(); refrescarDentro();
    if (q) q.focus();
  }

  // Pasos 7 a 11
  function pedirEntrada(id) {
    const r = A.evaluarEntrada(id);
    if (r.tipo === 'ok') return hacerEntrada(id, {});
    vista.fichaId = id;
    vista.decision = Object.assign({ personaId: id }, r);
    if (vista.ruta !== 'recepcion') { location.hash = '#recepcion'; return; }
    refrescarZona();
    const b = $('#zona .decision .boton'); if (b) b.focus();
  }
  function hacerEntrada(id, como) {
    const p = A.persona(id);
    const r = A.registrarEntrada(id, como);
    limpiarRecepcion();
    avisar(`Entrada registrada · ${esc(p.nombre)} · ${U.hhmm(r.estadia.entrada)}${r.cerroVieja ? ' · la anterior quedó sin salida' : ''}`, () => {
      A.deshacerEntrada(r.estadia.id, r.cerroVieja && r.cerroVieja.id); refrescarTodo(); avisar('Entrada deshecha. Quedó anotado.');
    });
  }
  // Antes de registrar una salida a menos de 5 minutos de la entrada (A.SALIDA_RAPIDA), se confirma (26-11): suele ser un
  // doble clic o la persona equivocada. Así no quedan visitas de «0 min».
  function pedirSalida(id) {
    const ab = A.abiertaDe(id), p = A.persona(id);
    const min = ab ? Math.floor((Date.now() - new Date(ab.entrada)) / 60000) : null;
    if (!ab || min >= A.SALIDA_RAPIDA) { hacerSalida(id); return; }
    abrirVentana({
      titulo: '¿Registrar su salida?',
      ancho: 440,
      cuerpo: `<p><b>${esc(p.nombre)}</b> entró ${min < 1 ? 'hace menos de un minuto' : `hace ${min} ${min === 1 ? 'minuto' : 'minutos'}`}, a las <span class="num">${U.hhmm(ab.entrada)}</span>.</p>
        <p class="suave">Si de verdad va saliendo, confírmalo. Si fue un error al marcar, cancela y su entrada sigue abierta.</p>`,
      pie: '<button class="boton secundario" data-accion="cerrar-ventana" autofocus>Cancelar</button><button class="boton" id="sr-ok">Sí, va saliendo</button>',
      alAbrir: v => v.querySelector('#sr-ok').addEventListener('click', () => { cerrarVentana(); hacerSalida(id); }),
    });
  }
  function hacerSalida(id) {
    const p = A.persona(id);
    const r = A.registrarSalida(id);
    if (r.tipo === 'sin-entrada') {
      vista.fichaId = id; vista.decision = { tipo: 'sin-entrada', personaId: id };
      if (vista.ruta !== 'recepcion') { location.hash = '#recepcion'; return; }
      refrescarZona(); return;
    }
    if (vista.fichaId === id) { vista.fichaId = null; vista.decision = null; }
    refrescarTodo();
    avisar(`Salida registrada · ${esc(p.nombre)} · estuvo ${U.duracion(new Date(r.estadia.salida) - new Date(r.estadia.entrada))}`, () => {
      A.deshacerSalida(r.estadia.id); refrescarTodo(); avisar('Salida deshecha. Quedó anotado.');
    });
  }
  function refrescarTodo() {
    if (vista.ruta === 'recepcion') { refrescarZona(); refrescarDentro(); } else render();
  }

  // ---------- Ventanas de recepción ----------
  function ventanaClaveDueno(motivo, alAutorizar) {
    abrirVentana({
      titulo: 'Clave del administrador',
      cuerpo: `<p>Para dejar pasar fuera de regla se necesita la clave del administrador. Queda anotado quién lo autorizó.</p>
        <p class="nota"><b>Motivo:</b> ${esc(motivo)}</p>
        <label class="campo"><span>Clave de 4 dígitos</span><input id="clave-dueno" type="password" inputmode="numeric" maxlength="4" autocomplete="off" autofocus></label>
        <p id="clave-error" class="error-campo" role="alert"></p>`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="clave-ok">Autorizar</button>`,
      alAbrir: v => {
        const ok = () => {
          const d = A.claveDueno(v.querySelector('#clave-dueno').value);
          if (!d) { v.querySelector('#clave-error').textContent = 'La clave no es la del administrador.'; v.querySelector('#clave-dueno').value = ''; v.querySelector('#clave-dueno').focus(); return; }
          cerrarVentana(); alAutorizar(d);
        };
        v.querySelector('#clave-ok').addEventListener('click', ok);
        v.querySelector('#clave-dueno').addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
      },
    });
  }

  function ventanaRechazo(id, motivoInicial) {
    const p = A.persona(id);
    const motivos = ['No es la persona de la foto', 'Plan vencido', 'No pagó el pase diario', 'Fuera de su horario', 'Plan congelado', 'Aforo completo', 'Otro motivo'];
    abrirVentana({
      titulo: 'No entra',
      cuerpo: `<p>${esc(p.nombre)} no entra. El motivo queda anotado en el Registro.</p>
        <fieldset style="border:0;padding:0;margin:0;display:grid;gap:10px"><legend style="font-weight:700;margin-bottom:8px">Motivo</legend>
        ${motivos.map(m => `<label class="check"><input type="radio" name="motivo" value="${esc(m)}" ${m === motivoInicial ? 'checked' : ''}> ${esc(m)}</label>`).join('')}</fieldset>
        <label class="campo"><span>Detalle (opcional)</span><textarea id="detalle"></textarea></label>`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="rechazo-ok">Anotar</button>`,
      alAbrir: v => v.querySelector('#rechazo-ok').addEventListener('click', () => {
        const m = (v.querySelector('input[name=motivo]:checked') || {}).value || 'Otro motivo';
        A.rechazar(id, m, v.querySelector('#detalle').value.trim());
        cerrarVentana(); limpiarRecepcion();
        avisar(`Anotado: ${esc(p.nombre)} no entró · ${esc(m)}`);
      }),
    });
  }

  // Campos de un cobro, iguales en «Registrar pago», «Pase diario» e «Inscribir socio».
  const MOTIVOS_MONTO = ['Convenio empresa', 'Promoción', 'Ajuste de precio', 'Cortesía'];
  // Modalidad (Full o Diurno, con su horario), plan (generales y especiales con su precio en esa modalidad), requisito
  // de los especiales, beneficio o descuento (no se acumulan), examen médico de ingreso, cuotas del anual, medio de pago
  // y lo recibido en efectivo. La nota dice cuánto se cobra hoy y hasta cuándo queda vigente (punto 3 del doc).
  function camposPagoHtml({ soloPase, sinPase, modalidad, inicial, leyenda }) {
    const aj = A.estado.ajustes, mod = modalidad || 'full';
    const tarjeta = (id, nombre) => `<label data-plan-card="${id}"><input type="radio" name="plan" value="${id}" ${id === inicial ? 'checked' : ''}><b>${esc(nombre)}</b><span class="suave num" data-precio></span></label>`;
    const generales = (sinPase ? [] : [['pase', 'Pase diario']]).concat(soloPase ? [] : aj.planes.filter(x => !x.especial).map(x => [x.id, x.nombre]));
    const especiales = soloPase ? [] : aj.planes.filter(x => x.especial).map(x => [x.id, x.nombre]);
    const modalidades = aj.modalidades.map(m => `<label><input type="radio" name="modalidad" value="${m.id}" ${m.id === mod ? 'checked' : ''}><b>${esc(m.nombre)}</b><span class="suave">${esc(A.textoHorario(m.id))}</span></label>`).join('');
    return `<fieldset class="pago-grupo"><legend>Modalidad</legend><div class="opciones-modalidad">${modalidades}</div></fieldset>
      <fieldset class="pago-grupo"><legend>${leyenda || (soloPase ? 'Pase' : 'Planes generales')}</legend><div class="opciones-plan compactas">${generales.map(([id, n]) => tarjeta(id, n)).join('')}</div></fieldset>
      ${especiales.length ? `<fieldset class="pago-grupo"><legend>Planes especiales</legend><div class="opciones-plan compactas">${especiales.map(([id, n]) => tarjeta(id, n)).join('')}</div></fieldset>` : ''}
      <label class="check pago-requisito" id="campo-requisito" hidden><input id="requisito" type="checkbox"> <span>Revisé: <b id="requisito-texto"></b></span></label>
      <div class="grilla-campos campos-pago">
        <label class="campo" id="campo-beneficio"><span>Beneficio o descuento</span><select id="beneficio"></select></label>
        <label class="campo" id="campo-cuotas" hidden><span>Pago del anual</span><select id="cuotas"><option value="1">En 1 cuota</option><option value="2">En 2 cuotas</option><option value="3">En 3 cuotas</option></select></label>
        <label class="campo"><span>${soloPase ? 'Total del pase' : 'Total del plan'}</span><span class="con-pesos"><input id="monto" type="number" min="0" step="10" inputmode="numeric" readonly></span><small id="monto-precio"></small></label>
        <label class="campo"><span>Medio de pago</span><select id="medio">${A.MEDIOS.map(m => `<option>${m}</option>`).join('')}</select></label>
        <label class="campo todo" id="campo-motivo" hidden><span id="motivo-titulo">Motivo del descuento</span><input id="motivo-monto" type="text" list="motivos-monto" autocomplete="off" placeholder="Por ejemplo: convenio empresa"><datalist id="motivos-monto">${MOTIVOS_MONTO.map(m => `<option value="${m}">`).join('')}</datalist></label>
        <label class="check todo" id="campo-examen" hidden><input id="examen" type="checkbox"> <span>Examen médico de ingreso · <b id="examen-precio"></b></span></label>
        <label class="campo" id="campo-recibido" hidden><span>Recibí en efectivo</span><span class="con-pesos"><input id="recibido" type="number" min="0" step="10" inputmode="numeric" placeholder="Opcional, para el vuelto"></span></label>
      </div>
      <p class="nota" id="periodo" aria-live="polite"></p>
      <p id="pago-error" class="error-campo" role="alert"></p>`;
  }
  function conectarCamposPago(v, p, { fijarModalidad } = {}) {
    const q = s => v.querySelector(s), aj = A.estado.ajustes, b = aj.beneficios;
    const primerPlan = !p || A.esPrimerPlan(p), sinExamen = !p || !p.examenIngreso;
    const BENEFICIOS = { preinscripcion: `Preinscripción · ${b.preinscripcion}% del primer mes`, duo: `Plan Dúo / familiar · ${b.duo}%`, otro: 'Otro descuento u otro monto' };
    const mod = () => (q('input[name=modalidad]:checked') || {}).value || 'full';
    const planSel = () => (q('input[name=plan]:checked') || {}).value;
    if (fijarModalidad) v.querySelectorAll('input[name=modalidad]').forEach(r => { r.checked = r.value === fijarModalidad; r.disabled = r.value !== fijarModalidad; });
    let examenTocado = false;
    // Precio de cada tarjeta en la modalidad elegida; las que no existen en esa modalidad quedan apagadas.
    const pintarPlanes = () => {
      const m = mod(), otra = aj.modalidades.find(x => x.id !== m);
      v.querySelectorAll('[data-plan-card]').forEach(l => {
        const pr = A.precioDe(l.dataset.planCard, m), inp = l.querySelector('input');
        inp.disabled = pr == null; l.classList.toggle('no-hay', pr == null);
        l.querySelector('[data-precio]').textContent = pr == null ? `solo ${otra ? otra.nombre : ''}` : U.pesos(pr);
      });
      const sel = q('input[name=plan]:checked');
      if (!sel || sel.disabled) {
        const libres = [...v.querySelectorAll('input[name=plan]')].filter(i => !i.disabled);
        const elegido = libres.find(i => i.value === 'mensual') || libres.find(i => i.value !== 'pase') || libres[0];
        if (elegido) elegido.checked = true;
      }
    };
    // Beneficios: la pre-inscripción solo en el primer plan; los planes especiales y el pase no llevan beneficio
    // (los descuentos no se acumulan), pero siempre se puede escribir otro monto con su motivo.
    const pintarBeneficios = () => {
      const pl = A.plan(planSel()), sel = q('#beneficio'), antes = sel.value, ops = [['', 'Sin descuento']];
      if (pl && !pl.especial) { if (primerPlan) ops.push(['preinscripcion', BENEFICIOS.preinscripcion]); ops.push(['duo', BENEFICIOS.duo]); }
      ops.push(['otro', BENEFICIOS.otro]);
      sel.innerHTML = ops.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('');
      sel.value = ops.some(o => o[0] === antes) ? antes : '';
    };
    const totalPlan = () => {
      const plan = planSel(), m = mod(), precio = A.precioDe(plan, m), ben = q('#beneficio').value;
      if (ben === 'preinscripcion') return precio - Math.round((A.precioDe('mensual', m) || precio) * b.preinscripcion / 100);
      if (ben === 'duo') return precio - Math.round(precio * b.duo / 100);
      return precio;
    };
    const actualizar = cambio => {
      q('#pago-error').textContent = '';
      v.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
      if (cambio === 'modalidad' || cambio === 'inicio') pintarPlanes();
      if (cambio === 'modalidad' || cambio === 'plan' || cambio === 'inicio') pintarBeneficios();
      const plan = planSel(), pl = A.plan(plan), m = mod(), precio = A.precioDe(plan, m), ben = q('#beneficio').value, otro = ben === 'otro';
      q('#monto').readOnly = !otro;
      if (!otro || ['beneficio', 'plan', 'modalidad', 'inicio'].includes(cambio)) q('#monto').value = totalPlan();
      const total = Number(q('#monto').value) || 0;
      q('#campo-motivo').hidden = !otro;
      q('#motivo-titulo').textContent = total > precio ? 'Motivo del otro monto' : 'Motivo del descuento';
      q('#monto-precio').textContent = total !== precio ? `Precio ${U.pesos(precio)}` : '';
      q('#campo-requisito').hidden = !(pl && pl.requisito);
      if (pl && pl.requisito) q('#requisito-texto').textContent = pl.requisito;
      if (cambio === 'plan') q('#requisito').checked = false;
      // El examen de ingreso se ofrece en el primer plan (o si el plan lo exige y todavía no lo tiene).
      const verExamen = plan !== 'pase' && sinExamen && (primerPlan || !!(pl && pl.examenObligatorio)), precioEx = A.precioExamen(plan, ben);
      q('#campo-examen').hidden = !verExamen;
      q('#examen-precio').textContent = (precioEx ? U.pesos(precioEx) : 'gratis') + (pl && pl.examenObligatorio ? ' · obligatorio en este plan' : '');
      if (verExamen && pl && pl.examenObligatorio) { q('#examen').checked = true; q('#examen').disabled = true; }
      else { q('#examen').disabled = false; if (!examenTocado) q('#examen').checked = verExamen && precioEx === 0; }
      const conCuotas = !!(pl && pl.cuotas);
      q('#campo-cuotas').hidden = !conCuotas;
      const n = conCuotas ? Number(q('#cuotas').value) : 1, examen = verExamen && q('#examen').checked;
      const hoyCobra = (n > 1 ? Math.round(total / n) : total) + (examen ? precioEx : 0);
      const efectivo = q('#medio').value === 'Efectivo', rec = Number(q('#recibido').value) || 0;
      q('#campo-recibido').hidden = !efectivo;
      const per = A.calcularPeriodo(p || { tipo: 'socio' }, plan), partes = [];
      if (total !== precio) partes.push(total < precio ? `Descuento <b class="num">${U.pesos(precio - total)}</b>` : `<b class="num">${U.pesos(total - precio)}</b> más que el precio`);
      if (examen) partes.push(`Examen médico ${precioEx ? `<b class="num">${U.pesos(precioEx)}</b>` : 'gratis'}`);
      partes.push(`Hoy se cobra <b class="num">${U.pesos(hoyCobra)}</b>${n > 1 ? ` (cuota 1 de ${n})` : ''}`);
      if (efectivo && rec) partes.push(rec >= hoyCobra ? `Vuelto <b class="num">${U.pesos(rec - hoyCobra)}</b>` : '<span class="sis-rojo">Lo recibido es menos que lo que se cobra</span>');
      partes.push(plan === 'pase' ? `Vale solo hoy, en horario ${esc(nombreMod(m))}.` : `Vigente del <b>${U.fechaCorta(per.desde)}</b> al <b>${U.fechaCorta(per.hasta)}</b>.`);
      q('#periodo').innerHTML = partes.join(' · ');
      return { plan, pl, m, precio, total, n, examen, hoyCobra, ben };
    };
    v.querySelectorAll('input[name=modalidad]').forEach(r => r.addEventListener('change', () => actualizar('modalidad')));
    v.querySelectorAll('input[name=plan]').forEach(r => r.addEventListener('change', () => { examenTocado = false; actualizar('plan'); }));
    q('#beneficio').addEventListener('change', () => actualizar('beneficio'));
    q('#examen').addEventListener('change', () => { examenTocado = true; actualizar(); });
    q('#requisito').addEventListener('change', () => actualizar());
    ['#monto', '#recibido'].forEach(s => q(s).addEventListener('input', () => actualizar()));
    ['#medio', '#cuotas'].forEach(s => q(s).addEventListener('change', () => actualizar()));
    actualizar('inicio');
    return {
      // Revisa lo elegido: devuelve el cobro o null (y marca lo que falta).
      leer() {
        const r = actualizar(), err = q('#pago-error');
        const marcar = (sel, msg) => { q(sel).setAttribute('aria-invalid', 'true'); q(sel).focus(); err.textContent = msg; return null; };
        if (!r.plan || r.precio == null) { err.textContent = 'Elige un plan.'; return null; }
        if (!(r.total > 0)) return marcar('#monto', 'Falta el monto.');
        if (r.pl && r.pl.requisito && !q('#requisito').checked) return marcar('#requisito', `Revisa el requisito: ${r.pl.requisito}.`);
        let motivo = '';
        if (r.ben === 'otro') { motivo = q('#motivo-monto').value.trim(); if (r.total !== r.precio && motivo.length < 3) return marcar('#motivo-monto', r.total < r.precio ? 'Escribe el motivo del descuento.' : 'Escribe por qué se cobra otro monto.'); }
        else if (r.ben) motivo = BENEFICIOS[r.ben];
        const medio = q('#medio').value, recibido = medio === 'Efectivo' ? Number(q('#recibido').value) || 0 : 0;
        if (recibido && recibido < r.hoyCobra) return marcar('#recibido', 'Lo recibido es menos que lo que se cobra hoy.');
        return { planId: r.plan, monto: r.total, medio, extra: { modalidad: r.m, motivo, beneficio: r.ben && r.ben !== 'otro' ? r.ben : null, recibido: recibido || null, examen: r.examen, requisito: !!(r.pl && r.pl.requisito), cuotas: r.n } };
      },
    };
  }

  // Pago: plan o pase diario. Al cobrar sale el comprobante (imprimir o mandar por WhatsApp).
  // `modalidad` fija la modalidad (por ejemplo, el pase Full para un socio Diurno que llega fuera de su horario).
  function ventanaPago(id, { darEntrada, soloPase, modalidad } = {}) {
    const p = A.persona(id);
    const inicial = soloPase ? 'pase' : (A.plan(p.plan) ? p.plan : 'mensual');
    const mod = modalidad || (soloPase ? (A.dentroDeHorario('diurno') ? 'diurno' : 'full') : (p.modalidad || 'full'));
    abrirVentana({
      titulo: soloPase ? (modalidad ? `Pase diario ${nombreMod(modalidad)}` : 'Pase diario') : 'Registrar pago',
      ancho: 760,
      cuerpo: `<p><b>${esc(p.nombre)}</b> · ${textoPlan(p)}</p>${camposPagoHtml({ soloPase, modalidad: mod, inicial })}`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button>${darEntrada ? '<button class="boton secundario" id="pago-solo">Solo cobrar</button>' : ''}<button class="boton" id="pago-ok">${darEntrada ? 'Cobrar y dar entrada' : 'Cobrar'}</button>`,
      alAbrir: v => {
        const campos = conectarCamposPago(v, p, { fijarModalidad: modalidad });
        const cobrar = entrar => {
          const c = campos.leer(); if (!c) return;
          let pago;
          try { pago = A.registrarPago(id, c.planId, c.monto, c.medio, c.extra); } catch (e) { v.querySelector('#pago-error').textContent = e.message; return; }
          cerrarVentana();
          if (entrar) pedirEntrada(id); else refrescarTodo();
          ventanaComprobante(pago.id, { recien: true });
        };
        v.querySelector('#pago-ok').addEventListener('click', () => cobrar(!!darEntrada));
        const solo = v.querySelector('#pago-solo'); if (solo) solo.addEventListener('click', () => cobrar(false));
      },
    });
  }

  // Cobrar la cuota que sigue de un plan anual (la 2 o la 3): monto fijo, medio de pago y lo recibido.
  function ventanaCuota(pagoId) {
    const x = A.estado.pagos.find(y => y.id === pagoId), p = A.persona(x.personaId);
    const c = A.cuotasPendientes(p).find(y => y.pago.id === pagoId);
    if (!c) { avisar('Ese plan ya no posee cuotas pendientes.'); return; }
    abrirVentana({
      titulo: `Cuota ${c.cuota} de ${c.de}`,
      cuerpo: `<p><b>${esc(p.nombre)}</b> · ${esc(nombrePlanDe(x.plan))} · ${esc(nombreMod(x.modalidad))} · vence el <span class="num">${U.fechaCorta(c.vence)}</span></p>
        <div class="grilla-campos campos-pago">
          <label class="campo"><span>Monto de la cuota</span><span class="con-pesos"><input id="monto" type="number" value="${c.monto}" readonly></span></label>
          <label class="campo"><span>Medio de pago</span><select id="medio">${A.MEDIOS.map(m => `<option>${m}</option>`).join('')}</select></label>
          <label class="campo" id="campo-recibido" hidden><span>Recibí en efectivo</span><span class="con-pesos"><input id="recibido" type="number" min="0" step="10" inputmode="numeric" placeholder="Opcional, para el vuelto"></span></label>
        </div>
        <p class="nota" id="periodo">El plan ya está vigente hasta el <b>${U.fechaCorta(p.vigenteHasta)}</b>: la cuota no cambia la fecha.</p>
        <p id="pago-error" class="error-campo" role="alert"></p>`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="pago-ok">Cobrar cuota</button>`,
      alAbrir: v => {
        const q = s => v.querySelector(s);
        const ver = () => { q('#campo-recibido').hidden = q('#medio').value !== 'Efectivo'; const rec = Number(q('#recibido').value) || 0; q('#periodo').innerHTML = (rec ? (rec >= c.monto ? `Vuelto <b class="num">${U.pesos(rec - c.monto)}</b> · ` : '<span class="sis-rojo">Lo recibido es menos que la cuota</span> · ') : '') + `El plan ya está vigente hasta el <b>${U.fechaCorta(p.vigenteHasta)}</b>: la cuota no cambia la fecha.`; };
        q('#medio').addEventListener('change', ver); q('#recibido').addEventListener('input', ver);
        q('#pago-ok').addEventListener('click', () => {
          let pago;
          try { pago = A.registrarCuota(pagoId, q('#medio').value, { recibido: q('#medio').value === 'Efectivo' ? Number(q('#recibido').value) || null : null }); }
          catch (e) { q('#pago-error').textContent = e.message; return; }
          cerrarVentana(); refrescarTodo(); ventanaComprobante(pago.id, { recien: true });
        });
      },
    });
  }

  // ---------- Comprobante de pago ----------
  // Blanco y negro, en letra de máquina, como una boleta de papel. Es un comprobante interno, no una boleta del SII.
  const numComp = n => String(n || 0).padStart(6, '0');
  const nombrePlanDe = id => id === 'pase' ? 'Pase diario' : id === 'cuota' ? 'Cuota' : ((A.plan(id) || {}).nombre || id);
  // Nombre de un pago: «Mensual · Diurno», «Pase diario · Full», «Cuota 2 de 3 · Anual Full».
  const nombrePago = x => x.plan === 'cuota' ? `Cuota ${x.cuota} de ${x.de} · ${nombrePlanDe(x.planOrigen)} ${nombreMod(x.modalidad)}` : `${nombrePlanDe(x.plan)} · ${nombreMod(x.modalidad)}`;
  // En la tabla de Pagos, corto: Full es lo normal y solo se marca Diurno (como en Socios).
  const nombrePagoCorto = x => x.plan === 'cuota' ? `Cuota ${x.cuota}/${x.de} · ${nombrePlanDe(x.planOrigen)}` : `${nombrePlanDe(x.plan)}${x.modalidad === 'diurno' ? ' · Diurno' : ''}`;
  const diaDe = iso => U.fechaCorta(U.fechaISO(new Date(iso)));
  function comprobanteHtml(x) {
    const p = A.persona(x.personaId) || {}, total = x.total == null ? x.monto : x.total, precio = x.precio == null ? total : x.precio;
    const fila = (a, b, clase = '') => `<div class="cp-fila ${clase}"><span>${a}</span><span>${b}</span></div>`;
    const cuotasDespues = x.cuotas ? A.cuotasPendientes(p).filter(c => c.pago.id === x.id) : [];
    return `<div class="comprobante">
      <img class="cp-logo" src="${LOGO_COMPROBANTE()}" alt="Advance Salud · Santa Juana">
      <b class="cp-titulo">Comprobante de pago</b>
      ${fila(`N° ${numComp(x.numero)}`, `${diaDe(x.cuando)} ${U.hhmm(x.cuando)}`)}
      <hr><div class="cp-nombre">${esc(p.nombre)}</div><div>RUT ${esc(p.rut)}</div><hr>
      ${fila(esc(nombrePago(x)), U.pesos(precio))}
      ${x.motivoMonto ? fila(total < precio ? 'Descuento' : 'Otro monto', `${total < precio ? '−' : '+'}${U.pesos(Math.abs(precio - total))}`) + `<div class="cp-nota">${esc(x.motivoMonto)}</div>` : ''}
      ${x.cuotas ? fila(`Total del plan · ${x.cuotas.de} cuotas`, U.pesos(total)) + fila(`Cuota 1 de ${x.cuotas.de}`, U.pesos(x.cuotas.monto)) : ''}
      ${x.examen ? fila('Examen médico de ingreso', x.examen.monto ? U.pesos(x.examen.monto) : 'gratis') : ''}
      ${fila('<b>Total pagado</b>', `<b>${U.pesos(x.monto)}</b>`, 'cp-total')}
      ${fila(esc(x.medio), x.recibido ? `recibió ${U.pesos(x.recibido)}` : '')}
      ${x.recibido ? fila('Vuelto', U.pesos(x.vuelto || 0)) : ''}
      ${cuotasDespues.length ? `<div class="cp-nota">Quedan ${cuotasDespues.map(c => `cuota ${c.cuota} (${U.pesos(c.monto)}) el ${U.fechaCorta(c.vence)}`).join(' y ')}.</div>` : ''}
      <hr><div>${x.plan === 'pase' ? `Vale solo el ${U.fechaCorta(x.desde)}` : `Vigente del ${U.fechaCorta(x.desde)} al ${U.fechaCorta(x.hasta)}`}</div>
      <div>Horario ${esc(nombreMod(x.modalidad))}: ${esc(A.textoHorario(x.modalidad || 'full'))}</div>
      ${x.requisito ? `<div class="cp-nota">Requisito revisado: ${esc(x.requisito)}</div>` : ''}
      <div>Atendió: ${esc(nombreUsuario(x.usuarioId))}</div>
      ${x.anulado ? `<div class="cp-anulado">ANULADO · ${esc(x.motivoAnulacion || '')}</div>` : ''}
      <hr><small>Advance Salud · Villagrán 199, Santa Juana. Valores con IVA incluido.<br>Comprobante interno, no válido como boleta.</small>
    </div>`;
  }
  // Teléfono para WhatsApp: solo dígitos, con el 56 de Chile adelante.
  function telWhatsapp(t) {
    const d = String(t || '').replace(/\D/g, '');
    if (d.length === 9 && d[0] === '9') return '56' + d;
    return d.length >= 11 ? d : null;
  }
  // Abre WhatsApp (web o la app) con el mensaje escrito; la persona de recepción lo revisa y lo envía.
  function abrirWhatsApp(tel, texto) {
    const a = document.createElement('a');
    a.href = `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`; a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }
  function textoWhatsappPago(x) {
    const p = A.persona(x.personaId);
    return `Hola, ${p.nombre.split(' ')[0]}. Este es tu comprobante de pago N° ${numComp(x.numero)} de Advance Salud Santa Juana: ${nombrePago(x)}, ${U.pesos(x.monto)} (${x.medio}). `
      + (x.plan === 'pase' ? `Vale solo el ${U.fechaCorta(x.desde)}.` : `Queda vigente del ${U.fechaCorta(x.desde)} al ${U.fechaCorta(x.hasta)}.`) + ' ¡Gracias!';
  }
  function imprimirComprobante(x) {
    const w = window.open('', '_blank', 'width=420,height=640');
    if (!w) { avisar('El navegador bloqueó la ventana para imprimir. Permite ventanas emergentes.'); return; }
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Comprobante N° ${numComp(x.numero)}</title>
      <style>body{margin:0;padding:16px;font:12px Consolas,'Courier New',monospace;color:#000}.comprobante{width:72mm;line-height:1.5}
      hr{border:0;border-top:1px dashed #000;margin:6px 0}.cp-logo{display:block;width:52mm;height:auto;margin:0 auto 4mm}.cp-titulo{display:block;font:800 14px system-ui,sans-serif}.cp-fila{display:flex;justify-content:space-between;gap:8px}
      .cp-nombre{font-weight:700}.cp-nota{font-size:11px}.cp-anulado{font-weight:700;margin-top:6px}small{display:block;margin-top:8px;font-size:10px}@media print{body{padding:0}}</style></head>
      <body>${comprobanteHtml(x)}<script>addEventListener('load',()=>setTimeout(()=>print(),100))<\/script></body></html>`);
    w.document.close();
  }
  function ventanaComprobante(pagoId, { recien } = {}) {
    const x = A.estado.pagos.find(y => y.id === pagoId);
    if (!x) return;
    const tel = telWhatsapp((A.persona(x.personaId) || {}).telefono);
    abrirVentana({
      titulo: recien ? 'Pago registrado' : `Comprobante N° ${numComp(x.numero)}`,
      ancho: 440,
      cuerpo: comprobanteHtml(x),
      pie: `${x.anulado ? '' : '<button class="boton secundario cp-anular" id="cp-anular">Anular cobro</button>'}<button class="boton secundario" id="cp-imprimir">Imprimir</button><button class="boton secundario" id="cp-wa" ${tel ? '' : 'disabled title="No posee teléfono"'}>WhatsApp</button><button class="boton" data-accion="cerrar-ventana" autofocus>Listo</button>`,
      alAbrir: v => {
        v.querySelector('#cp-imprimir').addEventListener('click', () => imprimirComprobante(x));
        const an = v.querySelector('#cp-anular'); if (an) an.addEventListener('click', () => { cerrarVentana(); ventanaAnularPago(x.id); });
        v.querySelector('#cp-wa').addEventListener('click', () => { abrirWhatsApp(tel, textoWhatsappPago(x)); avisar('Se abrió WhatsApp con el comprobante. Revísalo y envíalo.'); });
      },
    });
  }

  // Pasos 1 y 3: inscribir socio o dar un pase diario a alguien nuevo.
  function ventanaPersona({ modo, id, prellenado = {} }) {
    const est = A.estado;
    const editar = modo === 'editar';
    const p = editar ? A.persona(id) : null;
    const pase = modo === 'pase';
    let foto = p ? p.foto : null;
    let flujo = null;
    const val = (k, d = '') => esc(p ? (k.includes('.') ? p.emergencia[k.split('.')[1]] : p[k]) : (prellenado[k] || d));
    abrirVentana({
      titulo: editar ? 'Editar datos' : pase ? 'Pase diario' : 'Inscribir socio',
      ancho: 780,
      cuerpo: `<div class="grilla-campos">
        <label class="campo todo"><span>Nombre completo</span><input id="f-nombre" type="text" value="${val('nombre')}" autocomplete="off"></label>
        <label class="campo"><span>RUT</span><input id="f-rut" type="text" value="${val('rut')}" autocomplete="off" placeholder="12.345.678-5"><small id="e-rut"></small></label>
        <label class="campo"><span>Teléfono</span><input id="f-tel" type="tel" value="${val('telefono', '+56 9 ')}"></label>
        ${pase ? '' : `<label class="campo"><span>Contacto de emergencia</span><input id="f-enom" type="text" value="${val('emergencia.nombre')}"></label>
        <label class="campo"><span>Teléfono del contacto</span><input id="f-etel" type="tel" value="${val('emergencia.telefono', '+56 9 ')}"></label>
        <div class="campo todo"><span>Foto (opcional)</span><div class="camara"><div id="foto-vista">${foto ? `<img src="${esc(foto)}" alt="Foto actual">` : ''}</div>
          <div class="acciones"><button type="button" class="boton secundario chico" id="tomar">Tomar foto con la cámara</button>
          <label class="boton secundario chico" style="cursor:pointer">Subir foto<input id="subir" type="file" accept="image/*" class="sr-only"></label>
          ${foto ? '<button type="button" class="enlace" id="quitar-foto">Quitar foto</button>' : ''}</div><small id="e-camara" class="suave"></small></div></div>`}
        ${editar ? '' : `<label class="check todo"><input id="f-acepta" type="checkbox"> La persona aceptó que guardemos sus datos${pase ? '' : ' y su foto'} solo para controlar su acceso al gimnasio.</label>`}
      </div>
      ${editar ? '' : pase ? camposPagoHtml({ soloPase: true, modalidad: A.dentroDeHorario('diurno') ? 'diurno' : 'full', inicial: 'pase' })
        : camposPagoHtml({ sinPase: true, modalidad: 'full', inicial: 'mensual', leyenda: 'Plan y primer pago' })}
      <p id="e-general" class="error-campo" role="alert"></p>`,
      pie: editar ? `<button class="boton peligro-suave" id="p-eliminar">Eliminar socio</button><button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="p-ok">Guardar</button>`
        : pase ? `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="p-ok-entrar">Cobrar y dar entrada</button>`
          : `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton secundario" id="p-ok">Inscribir y cobrar</button><button class="boton" id="p-ok-entrar">Inscribir, cobrar y dar entrada</button>`,
      alCerrar: () => { if (flujo) flujo.getTracks().forEach(t => t.stop()); },
      alAbrir: v => {
        const q = s => v.querySelector(s);
        const ponerFoto = url => { foto = url; q('#foto-vista').innerHTML = `<img src="${esc(url)}" alt="Foto tomada">`; };
        const achicar = (fuente, ancho, alto) => { const c = document.createElement('canvas'); c.width = 240; c.height = 180; const r = Math.max(240 / ancho, 180 / alto); c.getContext('2d').drawImage(fuente, (240 - ancho * r) / 2, (180 - alto * r) / 2, ancho * r, alto * r); return c.toDataURL('image/jpeg', .8); };
        const campos = editar ? null : conectarCamposPago(v, null);
        if (q('#tomar')) q('#tomar').addEventListener('click', async () => {
          if (flujo) {
            const video = q('#foto-vista video');
            ponerFoto(achicar(video, video.videoWidth, video.videoHeight));
            flujo.getTracks().forEach(t => t.stop()); flujo = null; q('#tomar').textContent = 'Tomar otra foto'; return;
          }
          try {
            flujo = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
            q('#foto-vista').innerHTML = '<video autoplay playsinline muted></video>';
            q('#foto-vista video').srcObject = flujo;
            q('#tomar').textContent = 'Capturar';
          } catch (_) { q('#e-camara').textContent = 'No se pudo abrir la cámara. Puedes subir una foto.'; }
        });
        if (q('#subir')) q('#subir').addEventListener('change', e => {
          const archivo = e.target.files[0]; if (!archivo) return;
          const img = new Image(); img.onload = () => ponerFoto(achicar(img, img.width, img.height)); img.src = URL.createObjectURL(archivo);
        });
        if (q('#quitar-foto')) q('#quitar-foto').addEventListener('click', () => { foto = null; q('#foto-vista').innerHTML = ''; });
        q('#f-rut').addEventListener('blur', () => { const r = q('#f-rut').value; if (U.rutValido(r)) q('#f-rut').value = U.formatoRut(r); });

        const guardar = (cobrar, entrar) => {
          const err = q('#e-general'); err.textContent = '';
          v.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
          const nombre = q('#f-nombre').value.trim(), rut = q('#f-rut').value.trim(), tel = q('#f-tel').value.trim();
          const marcar = (sel, msg) => { q(sel).setAttribute('aria-invalid', 'true'); q(sel).focus(); err.textContent = msg; };
          if (nombre.split(/\s+/).length < 2) return marcar('#f-nombre', 'Escribe nombre y apellido.');
          if (!U.rutValido(rut)) return marcar('#f-rut', 'El RUT no es válido: revisa el dígito verificador.');
          if (tel.replace(/\D/g, '').length < 8) return marcar('#f-tel', 'Falta el teléfono.');
          if (!editar && !q('#f-acepta').checked) return marcar('#f-acepta', 'Sin su permiso no se pueden guardar sus datos.');
          const cobro = cobrar ? campos.leer() : null;
          if (cobrar && !cobro) return;
          try {
            if (editar) {
              A.editarPersona(id, { nombre, rut, telefono: tel, foto, emergencia: { nombre: q('#f-enom').value.trim(), telefono: q('#f-etel').value.trim() } });
              cerrarVentana(); refrescarTodo(); avisar('Datos guardados.'); return;
            }
            let persona = null;
            if (pase) {
              persona = A.estado.personas.find(x => !x.eliminado && U.limpiarRut(x.rut) === U.limpiarRut(rut));
              if (!persona) persona = A.inscribir({ tipo: 'pase', nombre, rut, telefono: tel });
            } else {
              persona = A.inscribir({ tipo: 'socio', nombre, rut, telefono: tel, foto, emergenciaNombre: q('#f-enom').value, emergenciaTelefono: q('#f-etel').value });
            }
            const pago = cobro ? A.registrarPago(persona.id, cobro.planId, cobro.monto, cobro.medio, cobro.extra) : null;
            cerrarVentana();
            avisar(pase ? `Pase diario cobrado · ${esc(persona.nombre)}` : `Inscrito · ${esc(persona.nombre)}${cobrar ? ' · pago registrado' : ''}`);
            if (entrar) pedirEntrada(persona.id); else { vista.q = ''; refrescarTodo(); }
            if (pago) ventanaComprobante(pago.id, { recien: true });
          } catch (e) { err.textContent = e.message; }
        };
        if (q('#p-ok')) q('#p-ok').addEventListener('click', () => guardar(!editar, false));
        if (q('#p-eliminar')) q('#p-eliminar').addEventListener('click', () => { cerrarVentana(); ventanaEliminar(id); });
        if (q('#p-ok-entrar')) q('#p-ok-entrar').addEventListener('click', () => guardar(true, true));
      },
    });
  }

  // ---------- Socios ----------
  // Socios (opción A): la tabla de sistema de Registro a todo el ancho y, abajo, la ficha de la fila elegida.
  // Filas densas, la fila elegida en azul con sus botones (Pago · F4, Editar · Enter o doble clic) y barra
  // de estado. Las flechas mueven la selección y la ficha la sigue; F3 lleva a la persona a Recepción.
  // Socio = persona con plan (vigente o vencido). Quien no tiene plan viene con pase diario y no sale aquí.
  // «Eliminados» muestra a los socios eliminados, solo para consultar su historial (no se editan ni cobran).
  const FILTROS_SOCIOS = [['todos', 'Todos'], ['vigentes', 'Vigentes'], ['por-vencer', 'Por vencer'], ['vencidos', 'Vencidos'], ['eliminados', 'Eliminados']];
  // La lista de socios se acorta lo justo para que la ficha de abajo quepa en la pantalla sin desplazar la página
  // (pedido del 26-11). Se recalcula al dibujar, al cambiar el tamaño de la ventana y cuando la ficha cambia de alto.
  // Nunca baja de 180 px (unas 4 filas); en el celular la lista va completa.
  let observadorFichaSocio = null;
  function ajustarAltoSocios() {
    const t = $('.socios-caja .sis-tabla');
    if (!t) return;
    if (innerWidth <= 700 || !$('#detalle-socio:not(.sin-detalle)')) { t.style.maxHeight = ''; return; }
    const sobra = document.documentElement.scrollHeight - innerHeight;
    t.style.maxHeight = Math.max(180, Math.floor(t.getBoundingClientRect().height - sobra)) + 'px';
  }
  function vigilarAltoSocios() {
    const t = $('.socios-caja .sis-tabla');
    // Primero la lista completa y después se acorta: así también crece si la pantalla es alta.
    if (t) t.style.maxHeight = Math.max(180, Math.floor(innerHeight * .9)) + 'px';
    ajustarAltoSocios();
    if (observadorFichaSocio) observadorFichaSocio.disconnect();
    const f = $('#detalle-socio');
    if (f && window.ResizeObserver) { observadorFichaSocio = new ResizeObserver(() => ajustarAltoSocios()); observadorFichaSocio.observe(f); }
  }
  window.addEventListener('resize', () => { if (vista.ruta === 'socios') vigilarAltoSocios(); });
  function pSocios() {
    const est = A.estado;
    const cumple = (p, f) => {
      if (f === 'todos') return true;
      const k = situacion(p).clave;
      if (f === 'vigentes') return k === 'al-dia' || k === 'por-vencer';
      if (f === 'vencidos') return k === 'vencido';
      return k === f;
    };
    if (!FILTROS_SOCIOS.some(f => f[0] === vista.sociosFiltro)) vista.sociosFiltro = 'todos';
    const pasa = p => cumple(p, vista.sociosFiltro);
    const socios = est.personas.filter(p => p.plan && !p.eliminado);
    const eliminados = est.personas.filter(p => p.eliminado);
    const cuantos = f => f === 'eliminados' ? eliminados.length : socios.filter(p => cumple(p, f)).length;
    const q = U.sinTildes(vista.sociosQ);
    const lista = (vista.sociosFiltro === 'eliminados' ? eliminados : socios.filter(pasa)).filter(p => !q || U.sinTildes(p.nombre).includes(q) || (/\d/.test(vista.sociosQ) && U.limpiarRut(p.rut).includes(U.limpiarRut(vista.sociosQ)))).sort((a, b) => a.nombre.localeCompare(b.nombre));
    // En pantalla ancha siempre hay una fila elegida y su ficha abajo; en tablet y celular la ficha aparece al tocar una fila.
    const ancha = window.matchMedia('(min-width: 1101px)').matches;
    if (!lista.some(p => p.id === vista.socioId)) vista.socioId = ancha && lista.length ? lista[0].id : null;
    const sel = vista.socioId && A.persona(vista.socioId);
    const titulo = vista.sociosFiltro === 'todos' ? 'Todos los socios' : (FILTROS_SOCIOS.find(f => f[0] === vista.sociosFiltro) || ['', 'Personas'])[1];
    // Inscribir socio y Pase diario van solo en Recepción, donde llega la gente.
    // Sin subtítulo (las cifras ya van en los filtros): ese espacio es para la planilla.
    return `<div class="encabezado compacto"><div><h1>Socios</h1></div></div>
      <div class="acciones" style="margin-bottom:12px;justify-content:space-between">
        <div class="filtros" role="group" aria-label="Filtrar">${FILTROS_SOCIOS.map(([k, t]) => `<button data-accion="filtro-socios" data-f="${k}" aria-pressed="${vista.sociosFiltro === k}">${t}<span class="cuenta num">${cuantos(k)}</span></button>`).join('')}</div>
        <div class="buscar-lateral"><label class="sr-only" for="q-socios">Buscar socio</label><input id="q-socios" type="search" placeholder="Buscar por nombre o RUT" value="${esc(vista.sociosQ)}"></div>
      </div>
      <div class="socios-vista">
        <div class="tarjeta sis-caja socios-caja">${lista.length ? tablaSocios(lista, titulo) : `<div class="sis-barra"><b class="sis-titulo">${titulo}</b></div><p class="vacio">No hay personas con ese filtro.</p>`}</div>
        <section class="tarjeta ficha-socio ${sel ? 'con-detalle' : 'sin-detalle'}" aria-label="Ficha" id="detalle-socio">${sel ? detalleSocio(sel) : ''}</section>
      </div>`;
  }

  function tablaSocios(lista, titulo) {
    const mes = hoy().slice(0, 7), visitasMes = {};
    A.estado.estadias.forEach(e => { if (!e.anulada && U.fechaISO(new Date(e.entrada)).slice(0, 7) === mes) visitasMes[e.personaId] = (visitasMes[e.personaId] || 0) + 1; });
    const vino = iso => { const f = U.fechaISO(new Date(iso)); return f === hoy() ? 'hoy' : f === U.sumarDias(hoy(), -1) ? 'ayer' : U.fechaCorta(f).slice(0, 5); };
    const nada = '<span class="suave">—</span>';
    let alDia = 0, porVencer = 0, vencidos = 0, sinPlan = 0;
    const filas = lista.map(p => {
      const s = situacion(p), v = s.v, pl = A.plan(p.plan), ult = A.ultimaEstadia(p.id);
      let estado, quedan = nada;
      if (p.eliminado) estado = `<span class="suave">Eliminado el ${U.fechaCorta(U.fechaISO(new Date(p.eliminado.cuando)))}</span>`;
      else if (s.clave === 'sin-plan') sinPlan++; else if (s.clave === 'vencido') vencidos++; else if (s.clave === 'por-vencer') porVencer++; else alDia++;
      if (p.eliminado) { /* ya tiene su estado */ }
      else if (s.paseHoy) { estado = 'Pase de hoy'; quedan = 'hoy'; }
      else if (s.clave === 'sin-plan') estado = '<span class="suave">Sin plan</span>';
      else if (s.clave === 'vencido') {
        estado = '<span class="sis-rojo">Vencido</span>';
        quedan = `<span class="sis-rojo" title="Venció hace ${v.vencido} ${v.vencido === 1 ? 'día' : 'días'}">−${v.vencido} d</span>`;
      } else if (congeladoHoy(p)) { estado = `<span class="sis-azul" title="Congelado hasta el ${U.fechaCorta(p.congelado.hasta)}">Congelado</span>`; quedan = `${v.quedan} d`; }
      else if (s.clave === 'por-vencer') { estado = '<span class="sis-ambar">Por vencer</span>'; quedan = `<span class="sis-ambar">${v.quedan} d</span>`; }
      else { estado = 'Al día'; quedan = `${v.quedan} d`; }
      const elegida = p.id === vista.socioId ? 'elegida' : '';
      const botones = p.eliminado ? '' : `<button class="sis-accion" data-accion="pagar" data-id="${p.id}" title="Registrar pago (F4)">Pago</button><button class="sis-accion" data-accion="editar" data-id="${p.id}" title="Editar datos (Enter o doble clic)">Editar</button>`;
      return `<tr class="${elegida}" data-accion="sel-fila" data-k="${p.id}" aria-selected="${!!elegida}">
        <td class="sis-nombre">${esc(p.nombre)}</td><td class="mono so-rut">${esc(p.rut)}</td><td class="mono so-tel">${p.telefono ? esc(p.telefono) : nada}</td>
        <td class="so-plan">${pl ? `${esc(pl.nombre)}${p.modalidad === 'diurno' ? ' <span class="suave">· Diurno</span>' : ''}` : nada}</td><td class="mono so-vence">${v.hasta && !s.paseHoy && s.clave !== 'sin-plan' ? U.fechaCorta(v.hasta) : nada}</td>
        <td class="mono der">${quedan}</td><td>${estado}</td><td class="so-ultima">${ult ? vino(ult.entrada) : '<span class="suave">nunca</span>'}</td>
        <td class="mono der so-mes">${visitasMes[p.id] || '<span class="suave">0</span>'}</td><td class="sis-acciones">${botones}</td></tr>`;
    }).join('');
    const pos = lista.findIndex(p => p.id === vista.socioId);
    return `<div class="sis-barra">
        <b class="sis-titulo">${titulo}</b>
        <span class="sis-pos num" id="sis-pos">${pos >= 0 ? `Fila ${pos + 1} de ${lista.length}` : ''}</span></div>
      <div class="sis-tabla"><table class="sistema" aria-label="Socios">
        <thead><tr><th>Nombre</th><th class="so-rut">RUT</th><th class="so-tel">Teléfono</th><th class="so-plan">Plan</th><th class="so-vence">Vence</th><th class="der">Quedan</th><th>Estado</th><th class="so-ultima">Últ. visita</th><th class="der so-mes">Este mes</th><th class="sis-acciones"><span class="sr-only">Acciones de la fila elegida</span></th></tr></thead>
        <tbody>${filas}</tbody></table></div>
      <div class="sis-estado">${vista.sociosFiltro === 'eliminados' ? `<span class="num">${lista.length} ${lista.length === 1 ? 'socio eliminado' : 'socios eliminados'}</span><span>solo para consultar su historial</span></div>` : `<span class="num">${lista.length} ${lista.length === 1 ? 'socio' : 'socios'}</span><span class="num">${alDia} al día</span>
        <span class="num ${porVencer ? 'sis-ambar' : ''}">${porVencer} por vencer</span><span class="num ${vencidos ? 'sis-rojo' : ''}">${vencidos} ${vencidos === 1 ? 'vencido' : 'vencidos'}</span>
        <span class="sis-atajos mono">↑↓ moverse · Enter o doble clic: editar · F4: pago · F3: recepción</span></div>`}`;
  }

  // Situación del plan: al día, por vencer, vencido o sin plan. Sin plan = viene con pase diario (no es socio)
  // y paga por día. paseHoy dice si hoy pagó un pase (entonces hoy puede entrar).
  function situacion(p) {
    const v = A.vigencia(p);
    const paseHoy = v.estado === 'vigente' && A.estado.pagos.some(x => x.personaId === p.id && !x.anulado && x.plan === 'pase' && x.hasta === v.hasta);
    if (!p.plan || v.estado === 'sin-plan') return { clave: 'sin-plan', v, paseHoy };
    if (paseHoy || v.estado === 'vencido') return { clave: 'vencido', v, paseHoy };
    return { clave: v.quedan <= 5 ? 'por-vencer' : 'al-dia', v, paseHoy: false };
  }

  // Vigencia en pocas palabras: barra con los días que quedan del plan (ámbar si quedan 5 o menos),
  // o una etiqueta si hoy pagó un pase, no tiene plan o está vencido.
  function vigenciaInfo(p) {
    const s = situacion(p), v = s.v;
    if (s.paseHoy) return { tipo: 'etiqueta', clase: 'azul', texto: 'Pase de hoy' };
    if (s.clave === 'sin-plan') return { tipo: 'etiqueta', clase: 'gris', texto: 'Pase diario' };
    if (v.estado === 'vencido') return { tipo: 'etiqueta', clase: 'roja', texto: 'Vencido' };
    const pl = A.plan(p.plan);
    // Días del período pagado (desde el ancla hasta el vencimiento, con lo congelado); si no hay ancla, 30 por mes.
    const total = Math.max(1, v.quedan, p.ancla && v.hasta ? U.diasEntre(p.ancla, v.hasta) + 1 : ((pl && pl.meses) || p.mesesPagados || 1) * 30);
    return { tipo: 'barra', quedan: v.quedan, pronto: v.quedan <= 5, ancho: Math.max(4, Math.min(100, v.quedan / total * 100)), total };
  }
  // La misma vigencia en una frase corta, que va después del estado («Sin plan · …»), sin repetirlo.
  function planEnPalabras(p) {
    const s = situacion(p), v = s.v;
    if (s.paseHoy) return 'pagó un pase diario, vale solo hoy.';
    if (s.clave === 'sin-plan') return 'paga un pase diario cada vez que viene, o se inscribe con un plan.';
    if (v.estado === 'vencido') return `venció el ${U.fechaCorta(v.hasta)}, hace ${v.vencido} ${v.vencido === 1 ? 'día' : 'días'}.`;
    const pl = A.plan(p.plan);
    if (congeladoHoy(p)) return `${esc(pl ? pl.nombre : 'Plan')} · congelado hasta el ${U.fechaCorta(p.congelado.hasta)}; vence el ${U.fechaCorta(v.hasta)}.`;
    return `${esc(pl ? pl.nombre : 'Plan')} · vigente hasta el ${U.fechaCorta(v.hasta)}.`;
  }

  // Ficha del socio, bajo la tabla: nombre, RUT y botones arriba; pestañas Plan, Pagos, Visitas y QR y teléfono
  // con el contenido a lo ancho. La pestaña elegida se mantiene al cambiar de socio. Color solo en texto.
  function detalleSocio(p) {
    const est = A.estado;
    const pagos = est.pagos.filter(x => x.personaId === p.id).sort((a, b) => b.cuando.localeCompare(a.cuando));
    const todas = est.estadias.filter(e => e.personaId === p.id && !e.anulada).sort((a, b) => b.entrada.localeCompare(a.entrada));
    const visitas = todas.slice(0, 8);
    const esteMes = todas.filter(e => U.fechaISO(new Date(e.entrada)).slice(0, 7) === hoy().slice(0, 7)).length;
    const tel = A.telefonoDe(p.id);
    const elim = p.eliminado;
    const pestana = ['plan', 'pagos', 'visitas'].concat(elim ? [] : ['qr']).includes(vista.socioPestana) ? vista.socioPestana : 'plan';
    const pestanas = [['plan', 'Plan'], ['pagos', `Pagos<span class="cuenta num">${pagos.filter(x => !x.anulado).length}</span>`], ['visitas', 'Visitas'], ['qr', 'QR y teléfono']];
    const i = vigenciaInfo(p), pl = A.plan(p.plan), ultPago = pagos.find(x => !x.anulado), ult = todas[0];
    const fecha = iso => U.fechaCorta(U.fechaISO(new Date(iso)));
    const nombrePlan = (id, x) => x ? esc(nombrePago(x)) : id === 'pase' ? 'Pase diario' : esc((A.plan(id) || {}).nombre || '');
    const estado = i.tipo === 'barra' ? (congeladoHoy(p) ? '<b class="sis-azul">Congelado</b>' : i.pronto ? '<b class="sis-ambar">Por vencer</b>' : '<b>Al día</b>')
      : `<b class="${{ roja: 'sis-rojo', ambar: 'sis-ambar', gris: 'suave' }[i.clase] || ''}">${i.texto}</b>`;
    const cuerpos = {
      plan: `<div class="fs-grilla">
        <div><span class="fs-et">Plan</span>
          ${i.tipo === 'barra' ? `<p><b>${esc(planConModalidad(p))}</b> · quedan <b class="num">${i.quedan}</b> de <span class="num">${i.total}</span> días</p>
          <span class="vigencia-barra grande ${i.pronto ? 'pronto' : ''}" aria-hidden="true"><i style="width:${i.ancho}%"></i></span>` : ''}
          <p>${estado}${i.tipo === 'barra' && congeladoHoy(p) ? ` <b class="sis-azul">hasta el <span class="num">${U.fechaCorta(p.congelado.hasta)}</span></b>` : ''}<span class="suave"> · ${i.tipo === 'barra' ? `${congeladoHoy(p) ? 'vence el' : 'hasta el'} <span class="num">${U.fechaCorta(A.vigencia(p).hasta)}</span>` : planEnPalabras(p)}</span></p></div>
        <div><span class="fs-et">Último pago</span>${ultPago ? `<p><span class="num">${fecha(ultPago.cuando)}</span> · <b class="num">${U.pesos(ultPago.monto)}</b></p>
          <p class="suave">${nombrePlan(ultPago.plan, ultPago)} · ${esc(ultPago.medio)} · ${esc(nombreUsuario(ultPago.usuarioId))}</p>` : '<p class="suave">Sin pagos.</p>'}</div>
        <div><span class="fs-et">Visitas</span><p><b class="num">${esteMes}</b> ${esteMes === 1 ? 'visita' : 'visitas'} este mes</p>
          <p class="suave">${ult ? `Última: <span class="num">${cuandoCorto(ult.entrada)}</span>${ult.fin ? '' : ' · está dentro'}` : 'Nunca ha venido.'}</p></div>
        <div><span class="fs-et">Emergencia</span><p>${p.emergencia && p.emergencia.nombre ? `${esc(p.emergencia.nombre)} · <span class="num">${esc(p.emergencia.telefono)}</span>` : '<span class="suave">Sin contacto</span>'}</p>
          <p class="suave">${p.creado ? `Inscrito el <span class="num">${fecha(p.creado)}</span>` : 'Sin fecha de inscripción'}</p></div>
      </div>${elim ? '' : beneficiosPlanHtml(p)}`,
      pagos: pagos.length ? `<table class="tabla compacta"><thead><tr><th>Fecha</th><th>N°</th><th>Plan</th><th>Medio</th><th>Registró</th><th class="der">Monto</th><th><span class="sr-only">Comprobante y anular</span></th></tr></thead>
        <tbody>${pagos.map(x => `<tr class="${x.anulado ? 'anulado' : ''}"><td class="num">${fecha(x.cuando)}</td><td class="mono">${numComp(x.numero)}</td><td>${nombrePlan(x.plan, x)}${x.anulado ? ' · anulado' : ''}${x.motivoMonto ? ` <span class="suave">· ${esc(x.motivoMonto)}</span>` : ''}</td><td>${esc(x.medio)}</td><td class="suave">${esc(nombreUsuario(x.usuarioId))}</td>
          <td class="der num">${x.anulado ? `<s>${U.pesos(x.monto)}</s>` : U.pesos(x.monto)}</td><td class="der fs-pago-acciones"><button class="enlace" data-accion="comprobante" data-id="${x.id}">Comprobante</button>${x.anulado || elim ? '' : `<button class="enlace" data-accion="anular-pago" data-id="${x.id}">Anular</button>`}</td></tr>`).join('')}</tbody></table>`
        : '<p class="suave">Todavía no posee pagos. «Registrar pago» está arriba.</p>',
      visitas: `<p class="suave">${esteMes ? `${esteMes} ${esteMes === 1 ? 'visita' : 'visitas'} este mes.` : 'Este mes todavía no ha venido.'}${visitas.length ? ` ${visitas.length === 1 ? 'La última:' : `Las últimas ${visitas.length}:`}` : ''}</p>
        ${visitas.length ? `<table class="tabla compacta"><thead><tr><th>Fecha</th><th>Entrada</th><th>Salida</th><th>Tiempo</th><th>Estado</th></tr></thead>
        <tbody>${visitas.map(e => `<tr><td class="num">${fecha(e.entrada)}</td><td class="num">${U.hhmm(e.entrada)}</td><td class="num">${e.salida ? U.hhmm(e.salida) : '<span class="suave">—</span>'}</td>
          <td class="num">${e.salida ? hmm(new Date(e.salida) - new Date(e.entrada)) : !e.fin ? `<span class="sis-azul">${hmm(Date.now() - new Date(e.entrada))}</span>` : '<span class="suave">—</span>'}</td>
          <td>${!e.fin ? '<span class="sis-azul">Dentro</span>' : e.fin === 'sin-salida' ? '<span class="sis-rojo">Sin salida</span>' : e.fin === 'cierre' ? 'Cerrada al cierre' : 'Salió'}</td></tr>`).join('')}</tbody></table>` : ''}`,
      qr: `<div class="fs-qr"><div class="credencial-mini" style="margin-top:0"><div>${svgQR(p.qr, 96)}</div><div><h3>Credencial QR</h3><p class="suave" style="margin-top:2px">Para entrar y salir escaneando.</p><button class="boton secundario chico" style="margin-top:8px" data-accion="ver-qr" data-id="${p.id}">Ver, imprimir o enviar</button></div></div>
        <div class="credencial-mini" style="grid-template-columns:1fr;margin-top:0"><div><h3>Su teléfono</h3><p class="suave" style="margin-top:2px">${tel ? `Ligado desde el ${U.fechaCorta(U.fechaISO(new Date(tel.creado)))}. Marca por su cuenta en la puerta.` : 'Sin ligar. Con el teléfono ligado, marca por su cuenta en la puerta.'}</p>
          <div class="acciones" style="margin-top:8px"><button class="boton secundario chico" data-accion="ligar" data-id="${p.id}">${tel ? 'Ligar otro teléfono' : 'Ligar su teléfono'}</button>${tel ? `<button class="enlace" data-accion="desligar" data-id="${p.id}">Desligar</button>` : ''}</div></div></div></div>`,
    };
    return `<div class="fs-cabeza">${p.foto ? avatar(p, 'medio') : ''}<div class="fs-titulo"><h2>${esc(p.nombre)}</h2><p class="suave num">${esc(p.rut)}${p.telefono ? ` · ${esc(p.telefono)}` : ''}</p></div>
        ${elim ? `<p class="fs-eliminado">Eliminado el <span class="num">${U.fechaCorta(U.fechaISO(new Date(elim.cuando)))} · ${U.hhmm(elim.cuando)}</span> · autorizó ${esc(nombreUsuario(elim.autorizo || elim.por))}${elim.motivo ? ` · ${esc(elim.motivo)}` : ''}</p><button class="boton secundario" data-accion="restaurar-socio" data-id="${p.id}">Restaurar socio</button>`
          : `<div class="acciones"><button class="boton" data-accion="abrir" data-id="${p.id}">Ir a Recepción</button><button class="boton secundario" data-accion="pagar" data-id="${p.id}">Registrar pago</button><button class="boton secundario" data-accion="editar" data-id="${p.id}">Editar datos</button></div>`}</div>
      <div class="pestanas" role="tablist" aria-label="Ficha de ${esc(p.nombre)}">${pestanas.filter(([k]) => !(elim && k === 'qr')).map(([k, t]) => `<button role="tab" id="pestana-${k}" aria-selected="${pestana === k}" aria-controls="panel-socio" data-accion="pestana-socio" data-p="${k}">${t}</button>`).join('')}</div>
      <div class="fs-cuerpo" role="tabpanel" id="panel-socio" aria-labelledby="pestana-${pestana}">${cuerpos[pestana]}</div>`;
  }

  // Lo que trae su plan, en filas cortas: horario de su modalidad, examen médico de ingreso, controles médicos
  // (semestral y anual), congelamiento (anual) y cuotas que faltan (anual en cuotas). Cada fila con su botón.
  function beneficiosPlanHtml(p) {
    const pl = A.plan(p.plan), filas = [];
    if (pl) filas.push(['Horario', `${esc(nombreMod(p.modalidad))} · ${esc(A.textoHorario(p.modalidad || 'full'))}`, '']);
    if (pl || p.examenIngreso) filas.push(['Examen médico de ingreso', p.examenIngreso ? `Hecho · se registró el <span class="num">${U.fechaCorta(U.fechaISO(new Date(p.examenIngreso.cuando)))}</span>`
      : `<span class="${pl && pl.examenObligatorio ? 'sis-rojo' : 'suave'}">${pl && pl.examenObligatorio ? 'Falta: es obligatorio en su plan' : 'No posee'}</span>`, '']);
    const c = A.controlesDe(p);
    if (c) filas.push(['Controles médicos', `<span class="num">${c.hechos} de ${c.incluidos}</span> incluidos${c.fecha ? ` · al tercer mes, desde el <span class="num">${U.fechaCorta(c.fecha)}</span>` : ''}${c.ultimo ? ` · último el <span class="num">${U.fechaCorta(U.fechaISO(new Date(c.ultimo.cuando)))}</span>` : ''}`,
      c.hechos < c.incluidos ? `<button class="enlace" data-accion="control-medico" data-id="${p.id}">Anotar control</button>` : '']);
    if (pl && pl.congelamiento) {
      const cg = p.congelado, x = A.pagoPlanActual(p), suyo = cg && x && cg.pagoId === x.id;
      filas.push(['Congelamiento', congeladoHoy(p) ? `<b>Congelado</b> del <span class="num">${U.fechaCorta(cg.desde)}</span> al <span class="num">${U.fechaCorta(cg.hasta)}</span>`
        : suyo ? `Usado · ${cg.dias} ${cg.dias === 1 ? 'día' : 'días'}${cg.desde > hoy() ? `, desde el <span class="num">${U.fechaCorta(cg.desde)}</span>` : ''}` : `Disponible · hasta ${pl.congelamiento} días`,
        congeladoHoy(p) || (suyo && cg.desde > hoy()) ? `<button class="enlace" data-accion="terminar-congelamiento" data-id="${p.id}">Terminar congelamiento</button>`
          : A.puedeCongelar(p) ? `<button class="enlace" data-accion="congelar" data-id="${p.id}">Congelar plan</button>` : '']);
    }
    A.cuotasPendientes(p).forEach(cu => filas.push([`Cuota ${cu.cuota} de ${cu.de}`, `<b class="num">${U.pesos(cu.monto)}</b> · vence el <span class="num ${cu.vence < hoy() ? 'sis-rojo' : ''}">${U.fechaCorta(cu.vence)}</span>`,
      `<button class="enlace" data-accion="cobrar-cuota" data-id="${cu.pago.id}">Cobrar cuota</button>`]));
    if (!filas.length) return '';
    return `<table class="fs-beneficios"><tbody>${filas.map(([a, b, c2]) => `<tr><th scope="row">${a}</th><td>${b}</td><td class="der">${c2}</td></tr>`).join('')}</tbody></table>`;
  }

  // Congelar el plan anual: desde qué día y cuántos días (hasta 30). La fecha de vencimiento se corre esos días.
  function ventanaCongelar(id) {
    const p = A.persona(id), pl = A.plan(p.plan);
    abrirVentana({
      titulo: 'Congelar plan',
      cuerpo: `<p><b>${esc(p.nombre)}</b> · ${esc(planConModalidad(p))} · vence el <span class="num">${U.fechaCorta(p.vigenteHasta)}</span></p>
        <p class="suave">El plan ${esc(pl.nombre.toLowerCase())} trae un congelamiento de hasta ${pl.congelamiento} días. Mientras esté congelado no puede entrar; si vuelve antes, se termina y se le devuelven los días que no usó.</p>
        <div class="grilla-campos"><label class="campo"><span>Desde</span><input id="cg-desde" type="date" value="${hoy()}" min="${hoy()}" max="${p.vigenteHasta}"></label>
        <label class="campo"><span>Días</span><input id="cg-dias" type="number" min="1" max="${pl.congelamiento}" value="${pl.congelamiento}"></label></div>
        <p class="nota" id="cg-nota"></p><p id="cg-error" class="error-campo" role="alert"></p>`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="cg-ok">Congelar</button>`,
      alAbrir: v => {
        const q = s => v.querySelector(s);
        const nota = () => { const d = Math.round(Number(q('#cg-dias').value)) || 0, desde = q('#cg-desde').value || hoy();
          q('#cg-nota').innerHTML = d > 0 ? `Congelado del <b>${U.fechaCorta(desde)}</b> al <b>${U.fechaCorta(U.sumarDias(desde, d - 1))}</b>. Su plan pasa a vencer el <b>${U.fechaCorta(U.sumarDias(p.vigenteHasta, d))}</b>.` : ''; };
        q('#cg-dias').addEventListener('input', nota); q('#cg-desde').addEventListener('change', nota); nota();
        q('#cg-ok').addEventListener('click', () => {
          try { A.congelar(id, q('#cg-desde').value, q('#cg-dias').value); } catch (e) { q('#cg-error').textContent = e.message; return; }
          cerrarVentana(); render(); avisar(`Plan congelado · ${esc(p.nombre)}. Ahora vence el ${U.fechaCorta(p.vigenteHasta)}.`);
        });
      },
    });
  }

  // Eliminar socio: siempre pide la clave del administrador (aunque el turno sea del dueño) y un motivo opcional.
  function ventanaEliminar(id) {
    const p = A.persona(id), dentro = A.abiertaDe(id);
    abrirVentana({
      titulo: 'Eliminar socio',
      cuerpo: `<p>Vas a eliminar a <b>${esc(p.nombre)}</b> <span class="suave num">· ${esc(p.rut)}</span>.</p>
        <p class="suave">Deja de aparecer en Socios y en la búsqueda, y su QR y su teléfono dejan de servir. Sus visitas y pagos siguen en el Registro.</p>
        ${dentro ? '<p class="error-campo">Está dentro del gimnasio: marca su salida antes de eliminarlo.</p>' : ''}
        <label class="campo"><span>Motivo (opcional)</span><input id="el-motivo" type="text" placeholder="Por ejemplo: se cambió de gimnasio" autocomplete="off"></label>
        <label class="campo"><span>Clave del administrador</span><input id="el-clave" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label>
        <p id="el-error" class="error-campo" role="alert"></p>`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton peligro" id="el-ok">Eliminar socio</button>`,
      alAbrir: v => {
        const err = v.querySelector('#el-error'), clave = v.querySelector('#el-clave');
        const ok = () => {
          err.textContent = '';
          const admin = A.claveDueno(clave.value);
          if (!admin) { err.textContent = 'La clave no es la del administrador.'; clave.value = ''; clave.focus(); return; }
          try { A.eliminarPersona(id, v.querySelector('#el-motivo').value.trim(), admin.id); }
          catch (e) { err.textContent = e.message; return; }
          cerrarVentana();
          if (vista.socioId === id) vista.socioId = null;
          if (vista.fichaId === id) { vista.fichaId = null; vista.decision = null; }
          render();
          avisar(`Eliminado · ${esc(p.nombre)}. Sus visitas y pagos siguen en el Registro.`);
        };
        v.querySelector('#el-ok').addEventListener('click', ok);
        clave.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
        v.querySelector('#el-motivo').focus();
      },
    });
  }

  // Restaurar socio: también pide la clave del administrador.
  function ventanaRestaurar(id) {
    const p = A.persona(id);
    abrirVentana({
      titulo: 'Restaurar socio',
      cuerpo: `<p>Vas a restaurar a <b>${esc(p.nombre)}</b> <span class="suave num">· ${esc(p.rut)}</span>.</p>
        <p class="suave">Vuelve a aparecer en Socios y en la búsqueda, y su QR vuelve a servir. Hay que volver a ligar su teléfono.</p>
        <label class="campo"><span>Clave del administrador</span><input id="re-clave" type="password" inputmode="numeric" maxlength="4" autocomplete="off" autofocus></label>
        <p id="re-error" class="error-campo" role="alert"></p>`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="re-ok">Restaurar socio</button>`,
      alAbrir: v => {
        const err = v.querySelector('#re-error'), clave = v.querySelector('#re-clave');
        const ok = () => {
          err.textContent = '';
          const admin = A.claveDueno(clave.value);
          if (!admin) { err.textContent = 'La clave no es la del administrador.'; clave.value = ''; clave.focus(); return; }
          try { A.restaurarPersona(id, admin.id); } catch (e) { err.textContent = e.message; return; }
          cerrarVentana();
          vista.sociosFiltro = 'todos'; vista.sociosQ = ''; vista.socioId = id;
          render();
          avisar(`Restaurado · ${esc(p.nombre)}. Su QR vuelve a servir; hay que volver a ligar su teléfono.`);
        };
        v.querySelector('#re-ok').addEventListener('click', ok);
        clave.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
      },
    });
  }

  function ventanaAnularPago(pagoId) {
    const pago = A.estado.pagos.find(x => x.id === pagoId);
    abrirVentana({
      titulo: 'Anular pago',
      cuerpo: `<p>El pago de <b>${U.pesos(pago.monto)}</b> no se borra: queda marcado como anulado, con el motivo, y la fecha de vigencia se recalcula.</p>
        <label class="campo"><span>Motivo</span><input id="motivo" type="text" autofocus autocomplete="off"></label>
        <label class="campo"><span>Clave del administrador</span><input id="an-clave" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label>
        <p id="e-motivo" class="error-campo" role="alert"></p>`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton peligro" id="ok">Anular pago</button>`,
      alAbrir: v => {
        const err = v.querySelector('#e-motivo'), motivo = v.querySelector('#motivo'), clave = v.querySelector('#an-clave');
        const ok = () => {
          err.textContent = '';
          const m = motivo.value.trim();
          if (m.length < 4) { err.textContent = 'Escribe el motivo.'; motivo.focus(); return; }
          const admin = A.claveDueno(clave.value);
          if (!admin) { err.textContent = 'La clave no es la del administrador.'; clave.value = ''; clave.focus(); return; }
          A.anularPago(pagoId, m, admin.id); cerrarVentana(); render(); avisar(`Pago anulado · autorizó ${esc(admin.nombre)}. Quedó anotado.`);
        };
        v.querySelector('#ok').addEventListener('click', ok);
        [motivo, clave].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } }));
      },
    });
  }

  // ---------- Registro ----------
  function estadoEstadia(e) {
    if (e.anulada) return '<span class="marca">Anulada</span>';
    const m = [];
    if (!e.fin) m.push('<span class="marca dentro">Dentro</span>');
    if (e.fin === 'normal') m.push('Salió');
    if (e.fin === 'sin-salida') m.push('<span class="marca alerta">Sin salida</span>');
    if (e.fin === 'cierre') m.push('<span class="marca">Cerrada al cierre</span>');
    if (e.correcciones && e.correcciones.length) m.push('<span class="marca punteada">Corregida</span>');
    if (e.cargadaDespues) m.push('<span class="marca punteada">Cargada después</span>');
    if (e.como === 'gracia') m.push('<span class="marca punteada">Días de gracia</span>');
    if (e.como === 'permiso') m.push('<span class="marca punteada">Permiso del administrador</span>');
    return m.join(' ');
  }

  function filasRegistro() {
    const est = A.estado;
    const f = vista.registroFecha;
    const q = U.sinTildes(vista.registroQ);
    const filas = [];
    est.estadias.filter(e => U.fechaISO(new Date(e.entrada)) === f).forEach(e => filas.push({ tipo: 'estadia', t: e.entrada, e }));
    est.eventos.filter(e => U.fechaISO(new Date(e.cuando)) === f && ['rechazo', 'sin-entrada', 'permiso', 'gracia', 'pago-anulado', 'cierre', 'deshacer', 'eliminado', 'restaurado', 'caja'].includes(e.tipo)).forEach(ev => filas.push({ tipo: 'evento', t: ev.cuando, ev }));
    const filtro = vista.registroFiltro;
    return filas.filter(x => {
      if (filtro === 'dentro') return x.tipo === 'estadia' && !x.e.fin && !x.e.anulada;
      if (filtro === 'sin-salida') return x.tipo === 'estadia' && x.e.fin === 'sin-salida';
      if (filtro === 'avisos') return x.tipo === 'evento' || (x.e.como);
      if (filtro === 'corregidos') return x.tipo === 'estadia' && (x.e.correcciones.length || x.e.cargadaDespues || x.e.anulada);
      return true;
    }).filter(x => {
      if (!q) return true;
      const id = x.tipo === 'estadia' ? x.e.personaId : x.ev.personaId;
      const p = id && A.persona(id);
      return p && U.sinTildes(p.nombre).includes(q);
    }).filter(cumpleMas).sort((a, b) => b.t.localeCompare(a.t));
  }

  // Filtros del botón «Filtros», que se suman a los de arriba: plan, estado, quién registró y entre qué horas.
  // Estado de cada fila: dentro, salió (también la cerrada al cierre), sin salida, no entró, salida sin entrada o
  // anulada (también lo deshecho). Los demás avisos (permiso, pago anulado…) solo salen sin filtro de estado.
  const estadoFila = x => {
    if (x.tipo === 'evento') return { rechazo: 'no-entro', 'sin-entrada': 'sin-entrada', deshacer: 'anulada' }[x.ev.tipo] || 'otro';
    const e = x.e;
    return e.anulada ? 'anulada' : !e.fin ? 'dentro' : e.fin === 'sin-salida' ? 'sin-salida' : 'salio';
  };
  function cumpleMas(x) {
    const m = vista.registroMas;
    const id = x.tipo === 'estadia' ? x.e.personaId : x.ev.personaId;
    const p = id && A.persona(id);
    if (m.planes.length && !(p && m.planes.includes(p.plan || 'pase'))) return false;
    if (m.estado.length && !m.estado.includes(estadoFila(x))) return false;
    if (m.por.length && !(x.tipo === 'estadia' ? [x.e.entradaPor, x.e.salidaPor] : [x.ev.usuarioId]).some(u => m.por.includes(u))) return false;
    const h = U.hhmm(x.t);
    if (m.desde && h < m.desde) return false;
    if (m.hasta && h > m.hasta) return false;
    return true;
  }
  const cuantosFiltros = () => { const m = vista.registroMas; return m.planes.length + m.estado.length + m.por.length + (m.desde || m.hasta ? 1 : 0); };
  function filtrosRegistroHtml() {
    const m = vista.registroMas, n = cuantosFiltros();
    const caja = (grupo, valor, texto) => `<label class="check"><input type="checkbox" id="fm-${grupo}-${valor}" data-filtro="${grupo}" value="${valor}" ${m[grupo].includes(valor) ? 'checked' : ''}> ${texto}</label>`;
    const panel = vista.filtrosAbiertos ? `<div class="filtro-panel" role="dialog" aria-label="Filtros del registro">
        <fieldset><legend>Plan</legend>${A.estado.ajustes.planes.map(pl => caja('planes', pl.id, esc(pl.nombre))).join('')}${caja('planes', 'pase', 'Pase diario')}</fieldset>
        <fieldset><legend>Estado</legend>${caja('estado', 'dentro', 'Dentro')}${caja('estado', 'salio', 'Salió')}${caja('estado', 'sin-salida', 'Sin salida')}${caja('estado', 'no-entro', 'No entró')}${caja('estado', 'sin-entrada', 'Salida sin entrada')}${caja('estado', 'anulada', 'Anulada')}</fieldset>
        <fieldset><legend>Registró</legend>${A.estado.usuarios.map(u => caja('por', u.id, esc(u.nombre))).join('')}</fieldset>
        <fieldset><legend>Entre las</legend><div class="filtro-horas"><label class="sr-only" for="fm-desde">Desde</label><input type="time" id="fm-desde" data-filtro-hora="desde" value="${m.desde}"><span>y las</span><label class="sr-only" for="fm-hasta">Hasta</label><input type="time" id="fm-hasta" data-filtro-hora="hasta" value="${m.hasta}"></div></fieldset>
        <div class="filtro-pie"><button class="enlace" data-accion="filtros-limpiar">Limpiar filtros</button><button class="boton chico" data-accion="filtros-cerrar">Listo</button></div>
      </div>` : '';
    return `<div class="filtro-caja"><button class="boton secundario boton-filtro ${n ? 'activo' : ''}" data-accion="filtros-abrir" aria-expanded="${!!vista.filtrosAbiertos}" title="Filtrar por plan, estado, quién registró y horas">${icono('filtro')}Filtros${n ? `<span class="cuenta num">${n}</span>` : ''}</button>${panel}</div>`;
  }

  function pRegistro() {
    const filas = filasRegistro();
    const filtros = [['todo', 'Todo'], ['dentro', 'Dentro'], ['sin-salida', 'Sin salida'], ['avisos', 'Rechazos y permisos'], ['corregidos', 'Corregidos']];
    const nombreEv = { rechazo: 'No entró', 'sin-entrada': 'Salida sin entrada', permiso: 'Permiso del administrador', gracia: 'Días de gracia', 'pago-anulado': 'Pago anulado', cierre: 'Cierre del local', deshacer: 'Deshecho', eliminado: 'Socio eliminado', restaurado: 'Socio restaurado', caja: 'Cierre de caja' };
    return `<div class="encabezado"><div><h1>Registro</h1><p class="suave">Entradas, salidas y todo lo que pasó en recepción.</p></div>
      <div class="acciones no-imprimir"><button class="boton secundario" data-accion="cargar-planilla">Cargar desde la planilla</button><button class="boton secundario" data-accion="excel">Descargar Excel</button><button class="boton secundario" data-accion="imprimir">Imprimir</button></div></div>
      <div class="acciones no-imprimir" style="margin-bottom:16px;justify-content:space-between">
        <div class="acciones"><label class="sr-only" for="fecha-reg">Día</label><input id="fecha-reg" type="date" value="${vista.registroFecha}" max="${hoy()}" class="fecha-corta">
        <div class="filtros" role="group" aria-label="Filtrar">${filtros.map(([k, t]) => `<button data-accion="filtro-registro" data-f="${k}" aria-pressed="${vista.registroFiltro === k}">${t}</button>`).join('')}</div></div>
        <div class="registro-derecha">${filtrosRegistroHtml()}<div class="buscar-lateral"><label class="sr-only" for="q-reg">Buscar persona</label><input id="q-reg" type="search" placeholder="Buscar persona" value="${esc(vista.registroQ)}"></div></div>
      </div>
      ${paraRevisarHtml()}
      <div class="tarjeta sis-caja">${filas.length ? tablaSistema(filas, nombreEv) : '<header><h2>Todo el día</h2></header><p class="vacio">No hay movimientos con ese filtro.</p>'}</div>`;
  }

  // «Para revisar», en simple: una sola línea con cuántos pendientes hay y de qué tipo; «Ver» abre una lista
  // compacta (nombre, qué pasó, desde, cuánto lleva y «Corregir»). Pendiente = quedó sin salida, lleva más de las
  // horas del aviso (o quedó abierta en un día pasado), no entró o marcó salida sin entrada. No depende de los filtros.
  function paraRevisarHtml() {
    const est = A.estado, aj = est.ajustes, f = vista.registroFecha, esDiaHoy = f === hoy();
    const delDia = iso => U.fechaISO(new Date(iso)) === f;
    const items = [];
    const abiertas = esDiaHoy ? A.abiertas().filter(largo) : est.estadias.filter(e => !e.anulada && !e.fin && delDia(e.entrada));
    est.estadias.filter(e => !e.anulada && e.fin === 'sin-salida' && delDia(e.entrada))
      .forEach(e => items.push({ orden: 0, t: e.entrada, p: A.persona(e.personaId), que: '<span class="sis-rojo">Sin salida</span>', lleva: '', accion: 'ver-estadia', id: e.id, boton: 'Corregir' }));
    abiertas.forEach(e => items.push({ orden: 1, t: e.entrada, p: A.persona(e.personaId),
      que: `<span class="sis-ambar">${esDiaHoy ? `Más de ${aj.horasAviso} h dentro` : 'Visita abierta'}</span>`, lleva: esDiaHoy ? hmm(Date.now() - new Date(e.entrada)) : '', accion: 'ver-estadia', id: e.id, boton: 'Corregir' }));
    est.eventos.filter(ev => delDia(ev.cuando) && (ev.tipo === 'rechazo' || ev.tipo === 'sin-entrada')).forEach(ev => {
      const p = ev.personaId && A.persona(ev.personaId);
      items.push({ orden: ev.tipo === 'rechazo' ? 2 : 3, t: ev.cuando, p, que: ev.tipo === 'rechazo' ? `<span class="sis-rojo">No entró</span>${ev.texto ? ` <span class="suave">· ${esc(ev.texto)}</span>` : ''}` : '<span class="sis-rojo">Salida sin entrada</span>', lleva: '', accion: p ? 'abrir' : '', id: p ? p.id : '', boton: 'Ver ficha' });
    });
    if (!items.length) return `<div class="revisar listo"><span class="revisar-punto" aria-hidden="true"></span><b>Nada para revisar</b><span class="suave">· no hay visitas sin salida, personas con más de <span class="num">${aj.horasAviso}</span> h dentro ni rechazos.</span></div>`;
    items.sort((a, b) => a.orden - b.orden || a.t.localeCompare(b.t));
    const cuenta = o => items.filter(x => x.orden === o).length;
    const partes = [[cuenta(1), n => `${n} con más de ${aj.horasAviso} h dentro`], [cuenta(0), n => `${n} sin salida`], [cuenta(2), n => `${n} no ${n === 1 ? 'entró' : 'entraron'}`], [cuenta(3), n => `${n} ${n === 1 ? 'salida' : 'salidas'} sin entrada`]]
      .filter(([n]) => n).map(([n, t]) => t(n)).join(' · ');
    const abierto = !!vista.revisarTodos;
    return `<section class="revisar ${abierto ? 'abierto' : ''}" aria-label="Para revisar">
      <div class="revisar-linea"><span class="revisar-punto" aria-hidden="true"></span><b>Para revisar <span class="num">${items.length}</span></b><span class="revisar-resumen num">${partes}</span>
        <button class="enlace" data-accion="revisar-todos" aria-expanded="${abierto}">${abierto ? 'Ocultar' : 'Ver'}</button></div>
      ${abierto ? `<table class="tabla-revisar"><tbody>${items.map(x => `<tr><td class="rv-nombre">${x.p ? esc(x.p.nombre) : '<span class="suave">Alguien sin registrar</span>'}<span class="rv-que-movil">${x.que}</span></td><td class="rv-que">${x.que}</td>
        <td class="mono rv-desde">${cuandoCorto(x.t)}</td><td class="mono rv-lleva">${x.lleva}</td><td class="rv-accion">${x.accion ? `<button class="enlace" data-accion="${x.accion}" data-id="${x.id}">${x.boton}</button>` : ''}</td></tr>`).join('')}</tbody></table>` : ''}
    </section>`;
  }

  // «Todo el día» como pantalla de sistema: filas densas, la fila elegida en azul con sus botones al final
  // (Corregir · Enter, Anular · Supr, Ficha · F3) y barra de estado abajo. Un clic elige la fila,
  // doble clic o Enter la corrige, las flechas mueven la selección. Color solo en texto: rojo para lo que
  // es problema y azul para el tiempo de quien sigue dentro.
  const hmm = ms => { const m = Math.max(0, Math.round(ms / 60000)); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  function filasSistema(filas) {
    return filas.map(x => x.tipo === 'evento'
      ? { clave: `v:${x.ev.id}`, evento: x.ev, persona: x.ev.personaId && A.persona(x.ev.personaId) }
      : { clave: `e:${x.e.id}`, estadia: x.e, persona: A.persona(x.e.personaId) });
  }
  function tablaSistema(filas, nombreEv) {
    const lista = filasSistema(filas);
    if (!lista.some(f => f.clave === vista.registroSel)) vista.registroSel = lista.length ? lista[0].clave : null;
    const plan = p => {
      if (!p) return '';
      const i = vigenciaInfo(p), pl = A.plan(p.plan);
      if (i.tipo === 'etiqueta') return `<span class="${i.clase === 'roja' ? 'sis-rojo' : i.clase === 'ambar' ? 'sis-ambar' : ''}">${i.texto}</span>`;
      return `${esc(pl ? pl.nombre : 'Plan')} · <span class="${i.pronto ? 'sis-ambar' : ''}">${i.quedan} d</span>`;
    };
    const como = e => e.como === 'permiso' ? 'Con permiso' : e.como === 'gracia' ? 'Días de gracia' : e.via === 'telefono' ? 'Teléfono' : e.cargadaDespues ? 'Planilla' : 'Recepción';
    let dentro = 0, sinSalida = 0, rechazos = 0;
    const filasHtml = lista.map((f, n) => {
      const p = f.persona, elegida = f.clave === vista.registroSel ? 'elegida' : '';
      const botones = [f.estadia && !f.estadia.anulada && '<button class="sis-accion" data-accion="reg-corregir" title="Corregir (Enter o doble clic)">Corregir</button>',
        f.estadia && !f.estadia.anulada && '<button class="sis-accion" data-accion="reg-anular" title="Anular (Supr)">Anular</button>',
        p && !p.eliminado && '<button class="sis-accion" data-accion="reg-ficha" title="Ver la ficha (F3)">Ficha</button>'].filter(Boolean).join('');
      const celdas = (ent, sal, tie, est, por, nota, extra = '') => `<tr class="${elegida} ${extra}" data-accion="sel-fila" data-k="${f.clave}" aria-selected="${!!elegida}">
        <td class="mono">${ent}</td><td class="mono">${sal}</td><td class="mono sis-op">${tie}</td>
        <td class="sis-nombre">${p ? esc(p.nombre) : '<span class="suave">Todo el local</span>'}<span class="sis-acciones-movil">${botones}</span></td><td class="mono sis-rut">${p ? esc(p.rut) : ''}</td>
        <td class="sis-plan">${plan(p)}</td><td class="sis-como">${f.estadia ? como(f.estadia) : ''}</td><td>${est}</td><td class="suave sis-op sis-por">${esc(por)}</td>
        <td class="suave sis-nota" title="${esc(nota)}">${esc(nota)}</td><td class="sis-acciones">${botones}</td></tr>`;
      if (f.evento) {
        const ev = f.evento, rojo = ev.tipo === 'rechazo' || ev.tipo === 'sin-entrada';
        if (ev.tipo === 'rechazo') rechazos++;
        return celdas(U.hhmm(ev.cuando), '<span class="suave">—</span>', '<span class="suave">—</span>', `<span class="${rojo ? 'sis-rojo' : ev.tipo === 'permiso' || ev.tipo === 'gracia' ? 'sis-ambar' : 'suave'}">${nombreEv[ev.tipo]}</span>`, nombreUsuario(ev.usuarioId), ev.texto || '', 'evento');
      }
      const e = f.estadia;
      const nota = [e.correcciones && e.correcciones.length && `Corregida: ${e.correcciones[e.correcciones.length - 1].motivo}`, e.anulada && `Anulada: ${e.motivoAnulacion || ''}`, e.cargadaDespues && 'Cargada después', e.cierreSolo && 'Se cerró sola una hora después del cierre'].filter(Boolean).join(' · ');
      const por = e.salidaPor && e.salidaPor !== e.entradaPor ? `${nombreUsuario(e.entradaPor)} / ${nombreUsuario(e.salidaPor)}` : nombreUsuario(e.entradaPor);
      if (e.anulada) return celdas(U.hhmm(e.entrada), e.salida ? cuandoCorto(e.salida) : '—', '—', '<span class="suave">Anulada</span>', por, nota, 'anulada');
      if (!e.fin) { dentro++; return celdas(U.hhmm(e.entrada), '<span class="suave">—</span>', `<span class="sis-azul">${hmm(Date.now() - new Date(e.entrada))}</span>`, 'Dentro', por, nota); }
      if (e.fin === 'sin-salida') { sinSalida++; return celdas(U.hhmm(e.entrada), '<span class="sis-rojo">—</span>', '<span class="suave">—</span>', '<span class="sis-rojo">Sin salida</span>', por, nota); }
      return celdas(U.hhmm(e.entrada), cuandoCorto(e.salida), hmm(new Date(e.salida) - new Date(e.entrada)), e.fin === 'cierre' ? 'Cerrada al cierre' : 'Salió', por, nota);
    }).join('');
    const pos = lista.findIndex(f => f.clave === vista.registroSel);
    return `<div class="sis-barra">
        <b class="sis-titulo">Todo el día</b>
        <span class="sis-pos num" id="sis-pos">${pos >= 0 ? `Fila ${pos + 1} de ${lista.length}` : ''}</span></div>
      <div class="sis-tabla"><table class="sistema" aria-label="Movimientos del día">
        <thead><tr><th>Entrada</th><th>Salida</th><th class="sis-op">Tiempo</th><th>Nombre</th><th class="sis-rut">RUT</th><th class="sis-plan">Plan</th><th class="sis-como">Cómo</th><th>Estado</th><th class="sis-op sis-por">Registró</th><th class="sis-nota">Nota</th><th class="sis-acciones"><span class="sr-only">Acciones de la fila elegida</span></th></tr></thead>
        <tbody>${filasHtml}</tbody></table></div>
      <div class="sis-estado"><span class="num">${lista.length} ${lista.length === 1 ? 'movimiento' : 'movimientos'}</span><span class="num">${dentro} dentro</span>
        <span class="num ${sinSalida ? 'sis-rojo' : ''}">${sinSalida} sin salida</span><span class="num ${rechazos ? 'sis-rojo' : ''}">${rechazos} ${rechazos === 1 ? 'rechazo' : 'rechazos'}</span>
        <span class="sis-atajos mono">↑↓ moverse · Enter o doble clic: corregir · Supr: anular · F3: ficha</span></div>`;
  }
  // La fila elegida y lo que se puede hacer con ella (las filas de aviso no se corrigen ni se anulan).
  function filaElegida() {
    const k = vista.registroSel || '';
    if (k.startsWith('e:')) { const e = A.estado.estadias.find(x => x.id === k.slice(2)); return e ? { estadia: e, persona: A.persona(e.personaId) } : null; }
    if (k.startsWith('v:')) { const ev = A.estado.eventos.find(x => x.id === k.slice(2)); return ev ? { evento: ev, persona: ev.personaId && A.persona(ev.personaId) } : null; }
    return null;
  }
  function elegirFila(k, enfocar) {
    if (vista.ruta === 'socios') {
      vista.socioId = k;
      const a = $('#detalle-socio'), p = A.persona(k);
      if (a && p) { a.classList.remove('sin-detalle'); a.classList.add('con-detalle'); a.innerHTML = detalleSocio(p); }
    } else if (vista.ruta === 'pagos') vista.pagosSel = k;
    else vista.registroSel = k;
    const filas = [...document.querySelectorAll('.sistema tbody tr, .pa-tabla tbody tr')];
    filas.forEach(tr => { const si = tr.dataset.k === k; tr.classList.toggle('elegida', si); tr.setAttribute('aria-selected', String(si)); if (si && enfocar) tr.scrollIntoView({ block: 'nearest' }); });
    const pos = filas.findIndex(tr => tr.dataset.k === k), el = $('#sis-pos');
    if (el && pos >= 0) el.textContent = `Fila ${pos + 1} de ${filas.length}`;
  }
  function moverFila(paso) {
    const filas = [...document.querySelectorAll('.sistema tbody tr, .pa-tabla tbody tr')];
    if (!filas.length) return;
    const actual = vista.ruta === 'socios' ? vista.socioId : vista.ruta === 'pagos' ? vista.pagosSel : vista.registroSel;
    const i = filas.findIndex(tr => tr.dataset.k === actual);
    const j = Math.max(0, Math.min(filas.length - 1, (i < 0 ? 0 : i + paso)));
    elegirFila(filas[j].dataset.k, true);
  }
  function corregirElegida() {
    const f = filaElegida();
    if (!f) return;
    if (!f.estadia) { avisar('Los avisos (rechazos, permisos, cierres) no se corrigen: quedan como registro.'); return; }
    ventanaEstadia(f.estadia.id);
  }
  function anularElegida() {
    const f = filaElegida();
    if (!f) return;
    if (!f.estadia) { avisar('Los avisos (rechazos, permisos, cierres) no se anulan: quedan como registro.'); return; }
    if (f.estadia.anulada) { avisar('Esta visita ya está anulada.'); return; }
    ventanaEstadia(f.estadia.id);
    const m = $('#capa #motivo'); if (m) { m.placeholder = 'Motivo para anular la visita'; m.focus(); }
    const e = $('#capa #e-est'); if (e) e.textContent = 'Escribe el motivo y presiona «Anular».';
  }
  function fichaElegida() {
    const f = filaElegida();
    if (f && f.persona && f.persona.eliminado) avisar('Este socio fue eliminado: su ficha ya no está en Recepción.');
    else if (f && f.persona) abrirFicha(f.persona.id); else avisar('Esta fila no es de una persona.');
  }




  const aISO = (fecha, hora) => { const [y, m, d] = fecha.split('-').map(Number); const [h, mi] = hora.split(':').map(Number); return new Date(y, m - 1, d, h, mi).toISOString(); };
  const horaLocal = iso => U.hhmm(iso);

  function ventanaEstadia(id) {
    const e = A.estado.estadias.find(x => x.id === id);
    const p = A.persona(e.personaId);
    const fecha = U.fechaISO(new Date(e.entrada));
    abrirVentana({
      titulo: esc(p.nombre),
      cuerpo: `<p>${estadoEstadia(e)}</p>
        ${e.correcciones.length ? `<div class="nota"><b>Cambios</b>${e.correcciones.map(c => `<br><small>${cuandoCorto(c.cuando)} · ${esc(nombreUsuario(c.usuarioId))} · ${esc(c.motivo)} · antes ${U.hhmm(c.antes.entrada)} a ${c.antes.salida ? U.hhmm(c.antes.salida) : 'sin salida'}</small>`).join('')}</div>` : ''}
        ${e.anulada ? `<p class="nota">Anulada: ${esc(e.motivoAnulacion)}</p>` : `<div class="grilla-campos">
          <label class="campo"><span>Entrada del ${U.fechaCorta(fecha)}</span><input id="h-ent" type="time" value="${horaLocal(e.entrada)}"></label>
          <label class="campo"><span>Salida</span><input id="h-sal" type="time" value="${e.salida ? horaLocal(e.salida) : ''}"><small>déjala vacía si no se sabe</small></label>
          <label class="campo todo"><span>Motivo del cambio</span><input id="motivo" type="text" placeholder="Por ejemplo: marcó tarde, se equivocó de persona"></label></div>
          <p id="e-est" class="error-campo" role="alert"></p>`}`,
      pie: e.anulada ? `<button class="boton" data-accion="cerrar-ventana">Cerrar</button>` : `<button class="boton secundario" id="anular">Anular</button>${!e.fin ? '<button class="boton secundario" id="salir-ya">Marcar salida ahora</button>' : ''}<button class="boton" id="guardar">Guardar corrección</button>`,
      alAbrir: v => {
        if (e.anulada) return;
        const q = s => v.querySelector(s);
        const motivo = () => { const m = q('#motivo').value.trim(); if (m.length < 4) { q('#motivo').setAttribute('aria-invalid', 'true'); q('#motivo').focus(); q('#e-est').textContent = 'Escribe el motivo: queda en el Registro.'; return null; } return m; };
        q('#guardar').addEventListener('click', () => {
          const m = motivo(); if (!m) return;
          try {
            const sal = q('#h-sal').value;
            let salISO = sal ? aISO(fecha, sal) : null;
            if (salISO && salISO <= aISO(fecha, q('#h-ent').value)) salISO = aISO(U.sumarDias(fecha, 1), sal);
            A.corregirEstadia(id, aISO(fecha, q('#h-ent').value), salISO, m);
            cerrarVentana(); render(); avisar('Corrección guardada con su motivo.');
          } catch (err) { q('#e-est').textContent = err.message; }
        });
        q('#anular').addEventListener('click', () => { const m = motivo(); if (!m) return; A.anularEstadia(id, m); cerrarVentana(); render(); avisar('Visita anulada. Quedó anotado.'); });
        if (q('#salir-ya')) q('#salir-ya').addEventListener('click', () => { cerrarVentana(); hacerSalida(e.personaId); });
      },
    });
  }

  // Paso 23
  function ventanaPlanilla() {
    const personas = A.estado.personas.filter(p => !p.eliminado).sort((a, b) => a.nombre.localeCompare(b.nombre));
    abrirVentana({
      titulo: 'Cargar desde la planilla',
      cuerpo: `<p>Para lo que se anotó en papel cuando no había luz o computador. Queda con su hora real y con la marca «Cargada después».</p>
        <div class="grilla-campos">
        <label class="campo todo"><span>Persona</span><select id="pl-persona">${personas.map(p => `<option value="${p.id}">${esc(p.nombre)} · ${esc(p.rut)}</option>`).join('')}</select></label>
        <label class="campo"><span>Día</span><input id="pl-fecha" type="date" value="${vista.registroFecha}" max="${hoy()}"></label><span></span>
        <label class="campo"><span>Hora de entrada</span><input id="pl-ent" type="time"></label>
        <label class="campo"><span>Hora de salida</span><input id="pl-sal" type="time"><small>vacía si no se anotó</small></label></div>
        <p id="e-pl" class="error-campo" role="alert"></p>`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="pl-ok">Cargar</button>`,
      alAbrir: v => v.querySelector('#pl-ok').addEventListener('click', () => {
        const q = s => v.querySelector(s);
        const f = q('#pl-fecha').value, ent = q('#pl-ent').value, sal = q('#pl-sal').value;
        if (!f || !ent) { q('#e-pl').textContent = 'Falta el día o la hora de entrada.'; return; }
        try { A.cargarDespues(q('#pl-persona').value, aISO(f, ent), sal ? aISO(f, sal) : null); vista.registroFecha = f; cerrarVentana(); render(); avisar('Movimiento cargado con la marca «Cargada después».'); }
        catch (err) { q('#e-pl').textContent = err.message; }
      }),
    });
  }

  function descargarExcel() {
    const filas = filasRegistro().filter(x => x.tipo === 'estadia');
    const c = s => `"${String(s == null ? '' : s).replace(/"/g, '""')}"`;
    const lineas = [['Día', 'Entrada', 'Salida', 'Nombre', 'RUT', 'Minutos', 'Estado', 'Registró'].map(c).join(';')];
    filas.forEach(({ e }) => {
      const p = A.persona(e.personaId);
      const est = e.anulada ? 'Anulada' : !e.fin ? 'Dentro' : { normal: 'Salió', 'sin-salida': 'Sin salida', cierre: 'Cerrada al cierre' }[e.fin];
      lineas.push([U.fechaCorta(vista.registroFecha), U.hhmm(e.entrada), e.salida ? U.hhmm(e.salida) : '', p.nombre, p.rut, e.salida ? Math.round((new Date(e.salida) - new Date(e.entrada)) / 60000) : '', est + (e.correcciones.length ? ' (corregida)' : '') + (e.cargadaDespues ? ' (cargada después)' : ''), nombreUsuario(e.entradaPor)].map(c).join(';'));
    });
    bajarCSV(`registro-${vista.registroFecha}.csv`, lineas);
  }
  function bajarCSV(nombre, lineas) {
    const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- Pagos: cobros, caja del día y por cobrar ----------
  // Las cuatro ideas en una página: a la izquierda todos los cobros en la tabla de sistema (como Registro), con
  // período, filtros y totales por medio de pago; a la derecha la caja del día (lo cobrado por medio de pago, el
  // efectivo contado y la diferencia al cerrar) y los socios por cobrar, con aviso por WhatsApp y el botón Pago.
  const PERIODOS = [['hoy', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes'], ['fechas', 'Entre fechas']];
  function rangoPagos() {
    const h = hoy();
    if (vista.pagosPeriodo === 'semana') return { desde: U.sumarDias(h, -((new Date().getDay() + 6) % 7)), hasta: h };
    if (vista.pagosPeriodo === 'mes') return { desde: h.slice(0, 8) + '01', hasta: h };
    if (vista.pagosPeriodo === 'fechas') {
      const desde = vista.pagosDesde || h.slice(0, 8) + '01', hasta = vista.pagosHasta || h;
      return desde <= hasta ? { desde, hasta } : { desde: hasta, hasta: desde };
    }
    return { desde: h, hasta: h };
  }
  const cuantosFiltrosPagos = () => { const m = vista.pagosMas; return m.medios.length + m.modalidades.length + m.planes.length + m.por.length; };
  function filasPagos() {
    const { desde, hasta } = rangoPagos(), m = vista.pagosMas, texto = vista.pagosQ.trim(), q = U.sinTildes(texto);
    return A.pagosEntre(desde, hasta).filter(x => {
      if (q) {
        const p = A.persona(x.personaId) || { nombre: '', rut: '' };
        const porNumero = /^\d+$/.test(texto) && Number(texto) === x.numero;
        const porRut = /\d/.test(texto) && U.limpiarRut(texto).length >= 3 && U.limpiarRut(p.rut).includes(U.limpiarRut(texto));
        if (!porNumero && !porRut && !U.sinTildes(p.nombre).includes(q)) return false;
      }
      if (m.medios.length && !m.medios.includes(x.medio)) return false;
      if (m.modalidades.length && !m.modalidades.includes(x.modalidad || 'full')) return false;
      if (m.planes.length && !m.planes.includes(x.plan)) return false;
      if (m.por.length && !m.por.includes(x.usuarioId)) return false;
      return true;
    }).sort((a, b) => b.cuando.localeCompare(a.cuando));
  }
  function filtrosPagosHtml() {
    const m = vista.pagosMas, n = cuantosFiltrosPagos();
    const caja = (grupo, valor, texto) => `<label class="check"><input type="checkbox" id="fp-${grupo}-${U.sinTildes(valor)}" data-filtro="${grupo}" value="${esc(valor)}" ${m[grupo].includes(valor) ? 'checked' : ''}> ${texto}</label>`;
    const panel = vista.filtrosAbiertos ? `<div class="filtro-panel" role="dialog" aria-label="Filtros de pagos">
        <fieldset><legend>Medio de pago</legend>${A.MEDIOS.map(x => caja('medios', x, x)).join('')}</fieldset>
        <fieldset><legend>Modalidad</legend>${A.estado.ajustes.modalidades.map(m => caja('modalidades', m.id, esc(m.nombre))).join('')}</fieldset>
        <fieldset><legend>Plan</legend>${A.estado.ajustes.planes.map(pl => caja('planes', pl.id, esc(pl.nombre))).join('')}${caja('planes', 'pase', 'Pase diario')}${caja('planes', 'cuota', 'Cuotas del anual')}</fieldset>
        <fieldset><legend>Registró</legend>${A.estado.usuarios.map(u => caja('por', u.id, esc(u.nombre))).join('')}</fieldset>
        <div class="filtro-pie"><button class="enlace" data-accion="filtros-limpiar">Limpiar filtros</button><button class="boton chico" data-accion="filtros-cerrar">Listo</button></div>
      </div>` : '';
    return `<div class="filtro-caja"><button class="boton secundario boton-filtro ${n ? 'activo' : ''}" data-accion="filtros-abrir" aria-expanded="${!!vista.filtrosAbiertos}" title="Filtrar por medio de pago, modalidad, plan y quién registró">${icono('filtro')}Filtros${n ? `<span class="cuenta num">${n}</span>` : ''}</button>${panel}</div>`;
  }

  // Pagos (26-11, opción A): arriba, cinco cifras del período elegido (cobrado, efectivo, tarjeta, transferencia y
  // cuántos socios deben); abajo, a la izquierda los cobros y a la derecha quién debe, agrupado. La caja se cuadra en
  // Cierre del día. Las cifras siguen al período, a los filtros y a la búsqueda, igual que la tabla.
  const CLASE_MEDIO = { Efectivo: 'ef', Débito: 'de', Crédito: 'cr', Transferencia: 'tr' };
  const PERIODO_CORTO = { hoy: 'hoy', semana: 'esta semana', mes: 'este mes', fechas: 'en esas fechas' };
  const puntoMedio = m => `<i class="pa-punto ${CLASE_MEDIO[m] || ''}" aria-hidden="true"></i>`;
  const nCobros = n => `<span class="num">${n}</span> ${n === 1 ? 'cobro' : 'cobros'}`;
  const nAnulados = n => n ? ` · <span class="num">${n}</span> ${n === 1 ? 'anulado' : 'anulados'}` : '';
  function pPagos() {
    const filas = filasPagos(), validos = filas.filter(x => !x.anulado), anulados = filas.length - validos.length;
    const total = validos.reduce((s, x) => s + x.monto, 0), pm = {};
    ORDEN_CAJA.forEach(m => { pm[m] = { n: 0, monto: 0 }; });
    validos.forEach(x => { const m = pm[x.medio] || (pm[x.medio] = { n: 0, monto: 0 }); m.n++; m.monto += x.monto; });
    const { desde, hasta } = rangoPagos(), lista = porCobrar(), vencidos = lista.filter(x => !x.cuota && x.s.clave === 'vencido').length;
    const cifra = (clase, titulo, valor, detalle) => `<div class="pa-cifra ${clase}"><span>${titulo}</span><b class="num">${valor}</b><small>${detalle}</small></div>`;
    return `<div class="encabezado pa-enc"><div><h1>Pagos</h1><p class="suave">Lo que se cobró y quién tiene que pagar. La caja se cuadra en <a href="#cierre">Cierre del día</a>.</p></div>
      <div class="acciones"><button class="boton secundario" data-accion="excel-pagos">${icono('bajar')}Descargar Excel</button><button class="boton" data-accion="registrar-pago">Registrar pago</button></div></div>
      <div class="pa-cifras">
        ${cifra('principal', `Cobrado ${PERIODO_CORTO[vista.pagosPeriodo] || ''}`, U.pesos(total), nCobros(validos.length) + nAnulados(anulados))}
        ${cifra('', `${puntoMedio('Efectivo')}Efectivo`, U.pesos(pm.Efectivo.monto), `${nCobros(pm.Efectivo.n)}${vista.pagosPeriodo === 'hoy' ? ' · se cuenta al cerrar el día' : ''}`)}
        ${cifra('', `${puntoMedio('Débito')}Tarjeta`, U.pesos(pm['Débito'].monto + pm['Crédito'].monto), `Débito <span class="num">${U.pesos(pm['Débito'].monto)}</span> · Crédito <span class="num">${U.pesos(pm['Crédito'].monto)}</span>`)}
        ${cifra('', `${puntoMedio('Transferencia')}Transferencia`, U.pesos(pm.Transferencia.monto), nCobros(pm.Transferencia.n))}
        ${cifra(vencidos ? 'alerta' : '', 'Por cobrar', `${lista.length} ${lista.length === 1 ? 'socio' : 'socios'}`, lista.length ? `<span class="num">${vencidos}</span> con el plan vencido` : 'todos al día')}
      </div>
      <div class="pa-dos">
        <section class="tarjeta pa-card pa-cobros" aria-label="Cobros"><header><h2>Cobros</h2>
          <div class="filtros pa-periodos" role="group" aria-label="Período">${PERIODOS.map(([k, t]) => `<button data-accion="periodo-pagos" data-f="${k}" aria-pressed="${vista.pagosPeriodo === k}">${t}</button>`).join('')}</div>
          <div class="pa-herramientas">${filtrosPagosHtml()}<div class="buscar-lateral"><label class="sr-only" for="q-pagos">Buscar socio o número de comprobante</label><input id="q-pagos" type="search" placeholder="Buscar socio o N°" value="${esc(vista.pagosQ)}"></div></div>
          ${vista.pagosPeriodo === 'fechas' ? `<span class="pg-fechas pa-fechas"><label class="sr-only" for="pg-desde">Desde</label><input id="pg-desde" type="date" class="fecha-corta" value="${desde}" max="${hoy()}"><span class="suave">al</span><label class="sr-only" for="pg-hasta">Hasta</label><input id="pg-hasta" type="date" class="fecha-corta" value="${hasta}" max="${hoy()}"></span>` : ''}</header>
          ${tablaPagos(filas, total, anulados)}</section>
        ${porCobrarHtml(lista)}
      </div>`;
  }

  // Cobros: un clic (o Enter) abre el comprobante, donde también se anula; las flechas mueven la fila elegida, Supr
  // anula y F3 lleva a la ficha en Socios. N°, quién cobró y la nota quedan en el comprobante (y al pasar el mouse).
  function tablaPagos(filas, total, anulados) {
    if (!filas.length) return `<p class="vacio">${vista.pagosQ.trim() || cuantosFiltrosPagos() ? 'No hay cobros con ese filtro.' : 'No hay cobros en este período.'}</p>`;
    if (!filas.some(x => x.id === vista.pagosSel)) vista.pagosSel = filas[0].id;
    const varios = vista.pagosPeriodo !== 'hoy';
    const filasHtml = filas.map(x => {
      const p = A.persona(x.personaId) || { nombre: '' }, elegida = x.id === vista.pagosSel;
      const precio = x.precio == null ? x.monto : x.precio;
      const nota = x.anulado ? `Anulado: ${x.motivoAnulacion || ''}`
        : x.motivoMonto ? `${x.monto < precio ? 'Descuento' : 'Otro monto'} ${U.pesos(Math.abs(precio - x.monto))} · ${x.motivoMonto}` : '';
      const monto = x.anulado ? `<span class="pa-etiqueta gris">Anulado</span> <s>${U.pesos(x.monto)}</s>`
        : `${x.motivoMonto ? `<span class="pa-etiqueta azul">${x.monto < precio ? 'Descuento' : 'Otro monto'}</span> ` : ''}${U.pesos(x.monto)}`;
      return `<tr class="${elegida ? 'elegida' : ''} ${x.anulado ? 'anulada' : ''}" data-accion="sel-fila" data-k="${x.id}" aria-selected="${elegida}" title="N° ${numComp(x.numero)} · cobró ${esc(nombreUsuario(x.usuarioId))}${nota ? ' · ' + esc(nota) : ''}">
        ${varios ? `<td class="num pa-dia">${diaDe(x.cuando).slice(0, 5)}</td>` : ''}<td class="num pa-hora">${U.hhmm(x.cuando)}</td>
        <td class="pa-socio"><span class="pa-quien">${avatar(p)}<span><b>${esc(p.nombre)}</b><small class="pa-plan-bajo">${esc(nombrePagoCorto(x))} · ${esc(x.medio)}</small></span></span></td><td class="pa-plan">${esc(nombrePagoCorto(x))}</td>
        <td class="pa-medio">${puntoMedio(x.medio)}${esc(x.medio)}</td>
        <td class="num der pa-monto">${monto}</td>
        <td class="der pa-ver"><button class="pa-icono" data-accion="pago-ver" data-k="${x.id}" title="Ver comprobante N° ${numComp(x.numero)}" aria-label="Ver comprobante N° ${numComp(x.numero)}">${icono('comprobante')}</button></td></tr>`;
    }).join('');
    return `<div class="pa-scroll"><table class="pa-tabla tabla-pagos" aria-label="Cobros">
        <thead><tr>${varios ? '<th>Día</th>' : ''}<th>Hora</th><th>Socio</th><th class="pa-plan">Plan</th><th class="pa-medio">Medio</th><th class="der">Monto</th><th><span class="sr-only">Comprobante</span></th></tr></thead>
        <tbody>${filasHtml}</tbody></table></div>
      <footer class="pa-pie"><span>${nCobros(filas.length - anulados)}${nAnulados(anulados)} · toca un cobro para ver su comprobante o anularlo</span><b>Total <span class="num">${U.pesos(total)}</span></b></footer>`;
  }
  function pagoElegido() { return A.estado.pagos.find(x => x.id === vista.pagosSel) || null; }

  // Caja del día: lo que dice el sistema por medio de pago; recepción cuenta el efectivo, ve la diferencia y la
  // cierra (con motivo si no cuadra). Si después del cierre hubo cobros, pide contar de nuevo.
  const ORDEN_CAJA = ['Efectivo', 'Débito', 'Crédito', 'Transferencia'];
  function cajaAlDia(r) { const u = r.ultimo; return !!u && u.total === r.total && u.cobros === r.cobros && u.efectivo === r.porMedio.Efectivo.monto; }
  const difHtml = d => d ? `<b class="sis-rojo" style="white-space:nowrap">${d > 0 ? 'Sobran' : 'Faltan'} <span class="num">${U.pesos(Math.abs(d))}</span></b>` : '<b class="sis-verde">Cuadra</b>';
  // Caja (en Cierre del día desde el 26-11): cuánto debería haber en efectivo, cuánto se contó, la diferencia y su
  // motivo. Tarjetas y transferencias no se cuentan. Si después del cierre hubo cobros, pide contar de nuevo.
  function cajaHtml() {
    const r = A.resumenCaja(hoy()), u = r.ultimo, alDia = cajaAlDia(r), cerrada = alDia && !vista.cajaRecontar;
    const ef = r.porMedio.Efectivo, otros = ORDEN_CAJA.filter(m => m !== 'Efectivo').reduce((s, m) => s + r.porMedio[m].monto, 0);
    const pieOtros = `<p class="ci-otros">Tarjetas y transferencias (<b class="num">${U.pesos(otros)}</b>) no se cuentan: llegan directo al banco.</p>`;
    const cuerpo = cerrada
      ? `<p class="ci-grande num">${U.pesos(u.contado)} <small>contados</small></p>
        <p class="ci-linea">Cerrada a las <b class="num">${U.hhmm(u.cuando)}</b> por ${esc(nombreUsuario(u.usuarioId))} · ${difHtml(u.diferencia)}${u.motivo ? ` <span class="suave">· ${esc(u.motivo)}</span>` : ''}</p>
        <p class="suave ci-linea">El sistema decía <span class="num">${U.pesos(u.efectivo)}</span> en efectivo.</p>
        ${pieOtros}<button class="boton secundario ci-abajo" data-accion="caja-recontar">Contar de nuevo</button>`
      : `${u && !alDia && !vista.cajaRecontar ? `<p class="ci-aviso">Se cerró a las <span class="num">${U.hhmm(u.cuando)}</span>, pero después hubo cobros: cuenta de nuevo.</p>` : ''}
        <div class="ci-caja">
          <div class="ci-dato"><span>Debería haber en efectivo</span><b class="num">${U.pesos(ef.monto)}</b><small>${nCobros(ef.cobros)} en efectivo hoy</small></div>
          <label class="ci-dato" for="caja-contado"><span>¿Cuánto contaste?</span><input id="caja-contado" class="ci-contado num" type="number" min="0" step="10" inputmode="numeric" placeholder="$ 0"></label>
        </div>
        <p class="ci-dif"><span>Diferencia</span><span id="caja-dif" class="suave">se calcula al escribir lo contado</span></p>
        <label class="ci-motivo" for="caja-motivo"><span>Motivo, solo si no cuadra</span><input id="caja-motivo" type="text" placeholder="Ej.: se dio mal un vuelto" autocomplete="off"></label>
        <p id="caja-error" class="error-campo" role="alert"></p>
        ${pieOtros}
        <div class="ci-abajo ci-botones">${vista.cajaRecontar ? '<button class="boton secundario" data-accion="caja-no-recontar">Cancelar</button>' : ''}<button class="boton" data-accion="cerrar-caja">Cerrar caja</button></div>`;
    return `<section class="tarjeta ci-tarjeta" aria-label="Caja"><header><h2>Caja</h2><span class="ci-estado ${cerrada ? 'verde' : 'ambar'}">${cerrada ? 'Lista' : 'Pendiente'}</span></header>
      <div class="cuerpo ci-col">${cuerpo}</div></section>`;
  }
  function actualizarDiferencia() {
    const i = $('#caja-contado'), d = $('#caja-dif');
    if (!i || !d) return;
    if (i.value === '') { d.className = 'suave'; d.textContent = 'se calcula al escribir lo contado'; return; }
    d.className = ''; d.innerHTML = difHtml(Number(i.value) - A.resumenCaja(hoy()).porMedio.Efectivo.monto);
  }
  function cerrarCaja() {
    const err = $('#caja-error'), contado = $('#caja-contado'), motivo = $('#caja-motivo');
    err.textContent = '';
    try { const c = A.cerrarCaja(hoy(), contado.value, motivo.value); vista.cajaRecontar = false; render(); avisar(`Caja cerrada · ${c.diferencia ? `${c.diferencia > 0 ? 'sobran' : 'faltan'} ${U.pesos(Math.abs(c.diferencia))}` : 'cuadra'}. Quedó anotado.`); }
    catch (e) { err.textContent = e.message; (contado.value === '' ? contado : motivo).focus(); }
  }

  // Por cobrar: socios con el plan vencido o por vencer (los mismos de los filtros de Socios) y cuotas del anual que
  // vencen en los próximos 5 días o ya vencieron. «Avisar» abre WhatsApp con el mensaje escrito y queda anotado cuándo
  // se avisó; «Pago» abre la ventana de cobro y «Cuota» cobra la cuota que sigue.
  function porCobrar() {
    const planes = A.estado.personas.filter(p => p.plan && !p.eliminado).map(p => ({ p, s: situacion(p), fecha: String(p.vigenteHasta) }))
      .filter(x => x.s.clave === 'vencido' || x.s.clave === 'por-vencer');
    const limite = U.sumarDias(hoy(), 5), cuotas = [];
    A.estado.personas.filter(p => !p.eliminado).forEach(p => A.cuotasPendientes(p).filter(c => c.vence <= limite).forEach(c => cuotas.push({ p, cuota: c, fecha: c.vence })));
    return planes.concat(cuotas).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.p.nombre.localeCompare(b.p.nombre));
  }
  // Por cobrar (26-11): agrupado en plan vencido, vence esta semana y cuotas del anual, con la situación en palabras,
  // cuándo se avisó y los botones «Avisar» (WhatsApp) y «Cobrar».
  function porCobrarHtml(lista) {
    lista = lista || porCobrar();
    const grupos = [['vencido', 'Plan vencido', 'rojo'], ['pronto', 'Vence esta semana', 'ambar'], ['cuota', 'Cuotas del plan anual', 'azul']];
    const tipo = x => x.cuota ? 'cuota' : x.s.clave === 'vencido' ? 'vencido' : 'pronto';
    const dias = n => `<span class="num">${n}</span> ${n === 1 ? 'día' : 'días'}`;
    const fila = ({ p, s, cuota }) => {
      const tel = telWhatsapp(p.telefono), av = A.ultimoAviso(p.id);
      let situacion, rojo;
      if (cuota) {
        const d = U.diasEntre(hoy(), cuota.vence); rojo = d < 0;
        situacion = d < 0 ? `Cuota vencida hace ${dias(-d)}` : d === 0 ? 'La cuota vence hoy' : `La cuota vence en ${dias(d)}`;
      } else {
        const v = s.v; rojo = s.clave === 'vencido';
        situacion = s.paseHoy ? 'Solo pagó el pase de hoy' : rojo ? `Venció hace ${dias(v.vencido)}` : v.quedan === 0 ? 'Vence hoy' : `Vence en ${dias(v.quedan)}`;
      }
      const aviso = !tel ? 'sin teléfono' : av ? `avisado el <span class="num">${diaDe(av.cuando).slice(0, 5)}</span>` : 'sin avisar';
      const nombre = abierta('socios') ? `<button class="pa-nombre" data-accion="ver-socio" data-id="${p.id}" title="Ver su ficha en Socios">${esc(p.nombre)}</button>` : `<b class="pa-nombre">${esc(p.nombre)}</b>`;
      const detalle = cuota ? ` · cuota <span class="num">${cuota.cuota}</span> de <span class="num">${cuota.de}</span>, <span class="num">${U.pesos(cuota.monto)}</span>` : '';
      return `<li>${avatar(p)}<div class="pa-debe">${nombre}<small><span class="${rojo ? 'sis-rojo' : 'sis-ambar'}">${situacion}</span>${detalle} · ${aviso}</small></div>
        <div class="pa-botones">${tel ? `<button class="boton secundario mini pa-wsp" data-accion="avisar-cobro" data-id="${p.id}" ${cuota ? `data-pago="${cuota.pago.id}"` : ''} title="${av ? `Avisado el ${diaDe(av.cuando)}: avisar otra vez` : 'Abre WhatsApp con el mensaje listo'}">${icono('whatsapp')}Avisar</button>` : ''}${cuota
          ? `<button class="boton mini" data-accion="cobrar-cuota" data-id="${cuota.pago.id}">Cobrar cuota</button>` : `<button class="boton mini" data-accion="pagar" data-id="${p.id}">Cobrar</button>`}</div></li>`;
    };
    const cuerpo = grupos.map(([t, titulo, clase]) => { const l = lista.filter(x => tipo(x) === t); return l.length ? `<h3 class="pa-grupo ${clase}">${titulo} · <span class="num">${l.length}</span></h3><ul class="pa-lista">${l.map(fila).join('')}</ul>` : ''; }).join('');
    return `<section class="tarjeta pa-card pa-deben" aria-label="Por cobrar"><header><h2>Por cobrar</h2><span class="suave"><span class="num">${lista.length}</span> ${lista.length === 1 ? 'socio' : 'socios'}</span></header>
      ${lista.length ? `<div class="pa-scroll">${cuerpo}</div><footer class="pa-pie"><span>«Avisar» abre WhatsApp con el mensaje listo.</span></footer>`
      : '<p class="vacio">Nadie por cobrar: todos los socios están al día.</p>'}
    </section>`;
  }
  function avisarCobro(id, pagoId) {
    const p = A.persona(id), s = situacion(p), v = s.v, pl = A.plan(p.plan) || { nombre: 'plan' }, tel = telWhatsapp(p.telefono);
    if (!tel) { avisar('No posee teléfono: agrégalo en «Editar datos».'); return; }
    const hola = `Hola, ${p.nombre.split(' ')[0]}. Te escribimos de Advance Salud Santa Juana.`;
    const cu = pagoId && A.cuotasPendientes(p).find(c => c.pago.id === pagoId);
    const cuando = s.paseHoy ? 'está vencido' : s.clave === 'vencido' ? `venció el ${U.fechaCorta(v.hasta)}` : v.quedan === 0 ? 'vence hoy' : `vence el ${U.fechaCorta(v.hasta)}`;
    abrirWhatsApp(tel, cu ? `${hola} La cuota ${cu.cuota} de ${cu.de} de tu plan ${nombrePlanDe(cu.pago.plan)} (${U.pesos(cu.monto)}) ${cu.vence < hoy() ? 'venció' : 'vence'} el ${U.fechaCorta(cu.vence)}. Puedes pagarla en recepción.`
      : `${hola} Tu plan ${planConModalidad(p)} ${cuando}. Puedes renovarlo en recepción: ${U.pesos(A.precioDe(p.plan, p.modalidad) || 0)}.`);
    A.registrarAviso(id);
    render();
    avisar(`Se abrió WhatsApp con el aviso para ${esc(p.nombre)}. Quedó anotado.`);
  }

  // «Registrar pago» desde Pagos: primero se elige a quién (o se inscribe si es nuevo).
  function ventanaElegirPersona() {
    abrirVentana({
      titulo: 'Registrar pago',
      cuerpo: `<label class="campo"><span>¿A quién le cobras?</span><input id="ep-q" type="search" placeholder="Nombre o RUT" autocomplete="off" autofocus></label>
        <div id="ep-lista" class="ep-lista" aria-live="polite"></div>`,
      pie: '<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button>',
      alAbrir: v => {
        const q = v.querySelector('#ep-q'), lista = v.querySelector('#ep-lista');
        const pintar = () => {
          const t = q.value.trim(), r = t ? A.buscar(t) : [];
          lista.innerHTML = !t ? '<p class="suave">Escribe el nombre o el RUT. Enter elige al primero.</p>'
            : r.length ? r.map((p, i) => `<button class="ep-fila ${i === 0 ? 'primera' : ''}" data-accion="ep-elegir" data-id="${p.id}"><b>${esc(p.nombre)}</b><span class="mono suave">${esc(p.rut)}</span><span class="suave">${textoPlanCorto(p)}</span></button>`).join('')
            : `<p class="suave">No está registrado.</p><div class="acciones" style="margin-top:8px"><button class="boton secundario chico" data-accion="ep-nuevo" data-m="socio">Inscribir socio</button><button class="boton secundario chico" data-accion="ep-nuevo" data-m="pase">Pase diario</button></div>`;
        };
        q.addEventListener('input', pintar);
        q.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = lista.querySelector('[data-accion=ep-elegir]'); if (b) { e.preventDefault(); b.click(); } } });
        pintar();
      },
    });
  }

  function descargarPagos() {
    const { desde, hasta } = rangoPagos();
    const c = s => `"${String(s == null ? '' : s).replace(/"/g, '""')}"`;
    const lineas = [['N°', 'Día', 'Hora', 'Socio', 'RUT', 'Plan', 'Modalidad', 'Medio', 'Precio', 'Descuento', 'Total del plan', 'Cuotas', 'Examen médico', 'Pagado', 'Motivo del monto', 'Recibido', 'Vuelto', 'Registró', 'Estado'].map(c).join(';')];
    filasPagos().reverse().forEach(x => {
      const p = A.persona(x.personaId) || {}, total = x.total == null ? x.monto : x.total, precio = x.precio == null ? total : x.precio;
      lineas.push([numComp(x.numero), diaDe(x.cuando), U.hhmm(x.cuando), p.nombre, p.rut, x.plan === 'cuota' ? `Cuota ${x.cuota} de ${x.de} · ${nombrePlanDe(x.planOrigen)}` : nombrePlanDe(x.plan), nombreMod(x.modalidad), x.medio,
        precio, precio - total, total, x.cuotas ? `1 de ${x.cuotas.de}` : '', x.examen ? x.examen.monto : '', x.monto, x.motivoMonto || '',
        x.recibido || '', x.recibido ? x.vuelto : '', nombreUsuario(x.usuarioId), x.anulado ? `Anulado: ${x.motivoAnulacion || ''}` : 'Válido'].map(c).join(';'));
    });
    bajarCSV(`pagos-${desde}${desde !== hasta ? `-al-${hasta}` : ''}.csv`, lineas);
  }

  // ---------- Cierre del día (26-11, opción B: tablero) ----------
  // Arriba, una franja dice cuántos pasos faltan para cerrar el día (que no quede nadie dentro y que la caja cuadre).
  // Debajo, tres tarjetas: personas dentro, caja y gimnasio (cerrarlo antes de hora pide la clave del administrador).
  // Abajo, cómo fue el día: cifras, a qué hora vino la gente y lo que hay que revisar.
  function pCierre() {
    const lista = A.abiertas().sort((a, b) => a.entrada.localeCompare(b.entrada));
    const nadie = !lista.length, cajaLista = cajaAlDia(A.resumenCaja(hoy())) && !vista.cajaRecontar;
    const faltan = (nadie ? 0 : 1) + (cajaLista ? 0 : 1), h = A.horarioLocal(), abierto = A.localAbierto();
    const pasito = (listo, texto) => `<span class="ci-pasito ${listo ? 'listo' : ''}">${listo ? icono('ok') : '<i aria-hidden="true"></i>'}${texto}<span class="sr-only">${listo ? ': listo' : ': pendiente'}</span></span>`;
    const banda = `<div class="ci-banda ${faltan ? '' : 'lista'}" role="status"><p><b>${faltan ? `${faltan === 1 ? 'Falta 1 paso' : `Faltan ${faltan} pasos`} para cerrar el día` : 'Día cerrado'}</b>
        <span>${faltan ? (h ? ` · el gimnasio cierra a las <span class="num">${h[1]}</span>` : ' · hoy el gimnasio no abre') : ' · no queda nadie dentro y la caja está cerrada. Ya puedes cerrar sesión.'}</span></p>
      <div class="ci-pasitos">${pasito(nadie, 'Nadie dentro')}${pasito(cajaLista, 'Caja cerrada')}${faltan ? '' : `<button class="boton chico ci-salir" data-accion="cerrar-sesion">${icono('salir')}Cerrar sesión</button>`}</div></div>`;

    const dentro = `<section class="tarjeta ci-tarjeta" aria-label="Personas dentro"><header><h2>Personas dentro</h2><span class="ci-estado ${nadie ? 'verde' : 'ambar'}">${nadie ? 'Listo' : 'Pendiente'}</span></header>
      <div class="cuerpo ci-col"><p class="ci-grande num">${lista.length} <small>de ${A.estado.ajustes.aforo}</small></p>
        <p class="suave ci-linea">${nadie ? 'No queda nadie con la entrada marcada.' : `${lista.length === 1 ? 'Tiene' : 'Tienen'} la entrada marcada. Marca su salida a medida que se van.`}</p>
        ${nadie ? '' : `<ul class="ci-dentro">${lista.map(e => { const p = A.persona(e.personaId); return `<li>${avatar(p)}<span><b>${esc(p.nombre)}</b><small class="suave">desde <span class="num">${cuandoCorto(e.entrada)}</span></small></span><button class="pa-icono" data-accion="salida" data-id="${p.id}" title="Marcar la salida de ${esc(p.nombre)}" aria-label="Marcar la salida de ${esc(p.nombre)}">${icono('salir')}</button></li>`; }).join('')}</ul>
        <button class="boton secundario ci-abajo" data-accion="cerrar-local">No queda nadie: marcar ${lista.length === 1 ? 'su salida' : `las ${lista.length} salidas`}</button>`}</div></section>`;

    const manual = A.aperturaManual(), manana = A.horarioLocal(new Date(Date.now() + 86400000)), ahora = ahoraHHMM();
    const proxima = h && ahora < h[0] ? `Abre hoy a las ${h[0]}.` : manana ? `Abre mañana a las ${manana[0]}.` : 'Mañana no abre.';
    const gim = `<section class="tarjeta ci-tarjeta" aria-label="Gimnasio"><header><h2>Gimnasio</h2><span class="ci-estado ${abierto ? 'verde' : 'gris'}">${abierto ? 'Abierto' : 'Cerrado'}</span></header>
      <div class="cuerpo ci-col">
        <p class="ci-grande">${abierto ? (manual ? `Hasta las <span class="num">${U.hhmm(manual.hasta)}</span>` : h ? `Hasta las <span class="num">${h[1]}</span>` : 'Abierto') : 'Cerrado'}</p>
        <p class="suave ci-linea">${abierto ? (manual ? 'Se abrió fuera de horario con la clave del administrador. Desde esa hora nadie puede entrar con su QR.' : 'Se cierra solo a la hora de cierre: desde ahí nadie puede entrar con su QR. Si hoy cierras antes, ciérralo aquí.')
          : `Nadie puede entrar con su QR. ${proxima}`}</p>
        <button class="boton secundario ci-abajo" data-accion="abrir-cerrar-local">${icono('candado')}${abierto ? 'Cerrar el gimnasio ahora' : 'Abrir el gimnasio'}</button><small class="suave ci-nota">Pide la clave del administrador.</small></div></section>`;

    const r = A.resumenDia(hoy()), conGente = Object.keys(r.porHora).map(Number);
    const max = Math.max(1, ...Object.values(r.porHora));
    const hDesde = Math.min(h ? Number(h[0].slice(0, 2)) : 7, ...conGente), hHasta = Math.max(h ? Math.min(23, Number(h[1].slice(0, 2))) : 22, ...conGente);
    const horas = []; for (let x = hDesde; x <= hHasta; x++) horas.push(x);
    const punta = Object.entries(r.porHora).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    const quien = id => id ? (A.persona(id) || { nombre: '' }).nombre : 'Sin registrar';
    const revisar = [
      ...r.rechazos.map(x => ({ t: x.cuando, k: 'rechazo', c: 'rojo', q: quien(x.personaId), txt: esc(x.texto) })),
      ...r.permisos.map(x => ({ t: x.cuando, k: 'regla', c: 'ambar', q: quien(x.personaId), txt: esc(x.texto) + (x.autorizo ? ` · autorizó ${esc(nombreUsuario(x.autorizo))}` : '') })),
      ...r.sinSalida.map(e => ({ t: e.entrada, k: 'salir', c: 'gris', q: quien(e.personaId), txt: 'no marcó la salida' })),
    ].sort((a, b) => a.t.localeCompare(b.t)).map(x => `<li class="${x.c}">${icono(x.k)}<span class="num">${U.hhmm(x.t)}</span><span><b>${esc(x.q)}</b> · ${x.txt}</span></li>`).join('');
    const cuenta = (n, uno, varios) => `<span class="num">${n}</span> ${n === 1 ? uno : varios}`;
    const dia = `<section class="tarjeta ci-dia" aria-label="Así fue el día"><header><h2>Así fue el día</h2><span class="suave num">${U.fechaCorta(hoy())}</span></header>
      <div class="cuerpo">
        <div class="ci-cifras"><div><b class="num">${r.entradas}</b><span>${r.entradas === 1 ? 'entrada' : 'entradas'}</span></div><div><b class="num">${r.personas}</b><span>${r.personas === 1 ? 'persona distinta' : 'personas distintas'}</span></div>
          <div><b class="num">${r.pases}</b><span>${r.pases === 1 ? 'pase diario' : 'pases diarios'}</span></div><div><b class="num">${U.pesos(r.cobrado)}</b><span>cobrado</span></div></div>
        <div class="ci-bloque"><h3>Cuándo vino la gente${punta ? ` <small class="suave">· más gente a las <span class="num">${U.pad(Number(punta[0]))}:00</span></small>` : ''}</h3>
          ${r.entradas ? `<div class="ci-horas" style="grid-template-columns:repeat(${horas.length},minmax(0,1fr))">${horas.map(x => { const n = r.porHora[x] || 0; return `<div title="${U.pad(x)}:00 · ${n} ${n === 1 ? 'entrada' : 'entradas'}"><i style="height:${n / max * 100}%" class="${punta && Number(punta[0]) === x ? 'punta' : ''}"></i><small class="num">${x % 3 === 0 ? U.pad(x) : ''}</small></div>`; }).join('')}</div>` : '<p class="suave">Sin entradas hoy.</p>'}</div>
        <div class="ci-bloque"><h3>Para revisar <small class="suave">· ${revisar ? `${cuenta(r.rechazos.length, 'no entró', 'no entraron')} · ${cuenta(r.permisos.length, 'fuera de regla', 'fuera de regla')} · ${cuenta(r.sinSalida.length, 'sin salida', 'sin salida')}` : 'nada fuera de lo normal'}</small></h3>
          <ul class="ci-revisar">${revisar || '<li class="gris vacio-li">Nadie quedó fuera, nadie pasó fuera de regla y todos marcaron su salida.</li>'}</ul></div>
      </div></section>`;

    return `<div class="encabezado ci-enc"><div><h1>Cierre del día</h1></div></div>${banda}<div class="ci-tres">${dentro}${cajaHtml()}${gim}</div>${dia}`;
  }

  // ---------- Ajustes ----------
  // ---------- Soporte (pestaña de Ajustes, 26-11) ----------
  // Contacto con soporte, un formulario que arma el mensaje (con los datos del sistema) y lo abre listo en WhatsApp o en
  // el correo, preguntas frecuentes y los datos del sistema para copiarlos. Los datos de contacto son de ejemplo:
  // reemplazarlos por los reales del proveedor del sistema.
  const SOPORTE = {
    whatsapp: '+56 9 1234 5678',
    correo: 'soporte@ejemplo.cl',
    horario: 'Lunes a viernes, de 09:00 a 19:00 · sábado, de 10:00 a 14:00',
    respuesta: 'Respondemos en menos de 2 horas hábiles.',
  };
  const VERSION_SISTEMA = '26-11-2026';
  const PREGUNTAS_SOPORTE = [
    ['El lector QR no lee el código', 'Revisa que el lector esté conectado y que el cursor esté en el buscador de Recepción (F2). Si el código está dañado, en la ficha del socio, pestaña «QR y teléfono», puedes cambiarlo por uno nuevo.'],
    ['La cámara no se abre', 'El navegador solo permite usar la cámara en el mismo equipo (127.0.0.1) o con HTTPS. Desde otro equipo de la red, usa el lector USB.'],
    ['Un socio no puede marcar con su teléfono', 'Su teléfono debe estar ligado y conectado al wifi del gimnasio. Si cambió de teléfono, lígalo de nuevo desde su ficha con «Ligar su teléfono».'],
    ['Me equivoqué en una entrada o una salida', 'En Registro, elige la fila y usa «Corregir» o «Anular». Queda anotado quién hizo el cambio y por qué.'],
    ['Cobré mal un pago', 'En Pagos, elige el cobro, usa «Anular» con su motivo y después regístralo de nuevo.'],
    ['Olvidé mi contraseña', 'Escríbenos por WhatsApp o por correo y te ayudamos a recuperarla. Si todavía puedes entrar, cámbiala desde «Editar cuenta».'],
  ];
  function datosSistema() {
    const yo = A.usuario(A.estado.turno.usuarioId), ua = navigator.userAgent;
    const nav = (m => m ? `${m[1] === 'Edg' ? 'Edge' : m[1]} ${m[2]}` : 'desconocido')(ua.match(/(Edg)\/(\d+)/) || ua.match(/(Firefox)\/(\d+)/) || ua.match(/(Chrome)\/(\d+)/) || ua.match(/Version\/(\d+).*(Safari)/));
    return [
      ['Sistema', `Control de Gimnasio Advance · versión ${VERSION_SISTEMA}`],
      ['Gimnasio', 'Advance Salud · Santa Juana'],
      ['Usuario', `${yo.nombre} (${yo.rol === 'dueno' ? 'Superusuario' : 'Recepción'})`],
      ['Servidor', sync.activo ? `conectado · ${sync.direccion}` : 'sin servidor, solo este navegador'],
      ['Datos', `${A.estado.personas.length} personas · ${A.estado.pagos.length} pagos · ${A.estado.estadias.length} visitas`],
      ['Navegador', nav],
      ['Pantalla', `${innerWidth} × ${innerHeight}`],
      ['Fecha y hora', `${U.fechaCorta(hoy())} ${ahoraHHMM()}`],
    ];
  }
  const textoDatosSistema = () => datosSistema().map(([k, v]) => `${k}: ${v}`).join('\n');
  function soporteHtml(tarjeta) {
    return tarjeta('Contacto con soporte', 'Si algo no funciona o tienes una duda, escríbenos. Te respondemos por el mismo medio.',
        `<ul class="ajc-contacto">
          <li><span class="ajc-ico">${icono('whatsapp')}</span><span><b>WhatsApp</b><small class="num">${esc(SOPORTE.whatsapp)}</small></span></li>
          <li><span class="ajc-ico">${icono('correo')}</span><span><b>Correo</b><small>${esc(SOPORTE.correo)}</small></span></li>
          <li><span class="ajc-ico">${icono('reloj')}</span><span><b>Horario de atención</b><small>${esc(SOPORTE.horario)}</small></span></li>
        </ul><p class="ajc-detalle">${esc(SOPORTE.respuesta)} Fuera del horario, deja tu mensaje y lo vemos el siguiente día hábil.</p>`,
        `<a class="boton secundario" href="mailto:${esc(SOPORTE.correo)}">Escribir correo</a><a class="boton secundario" href="https://wa.me/${telWhatsapp(SOPORTE.whatsapp)}" target="_blank" rel="noopener">Abrir WhatsApp</a>`)
      + tarjeta('Escribir a soporte', 'Cuéntanos qué pasó. Junto al mensaje van los datos del sistema, para ayudarte más rápido.',
        `<div class="grilla-campos">
          <label class="campo"><span>Tipo</span><select id="so-tipo"><option>Problema</option><option>Pregunta</option><option>Sugerencia</option></select></label>
          <label class="campo"><span>Urgencia</span><select id="so-urgencia"><option>Normal</option><option>Alta · no puedo atender</option></select></label>
          <label class="campo todo"><span>Asunto</span><input id="so-asunto" type="text" placeholder="Por ejemplo: el lector QR no lee"></label>
          <label class="campo todo"><span>Qué pasó</span><textarea id="so-detalle" rows="4" placeholder="Qué estabas haciendo, qué esperabas y qué apareció"></textarea></label>
        </div><p id="so-error" class="error-campo" role="alert"></p>`,
        '<button class="boton secundario" data-accion="soporte-correo">Enviar por correo</button><button class="boton" data-accion="soporte-whatsapp">Enviar por WhatsApp</button>')
      + tarjeta('Antes de escribir', 'Las dudas más comunes y cómo resolverlas.',
        `<div class="ajc-faq">${PREGUNTAS_SOPORTE.map(([p, r]) => `<details><summary>${p}</summary><p>${r}</p></details>`).join('')}</div>`, '')
      + tarjeta('Datos del sistema', 'Si soporte te los pide, cópialos y pégalos en el mensaje.',
        `<dl class="ajc-dl">${datosSistema().map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`,
        '<button class="boton secundario" data-accion="soporte-copiar">Copiar datos</button>');
  }
  function enviarSoporte(medio) {
    const q = id => document.getElementById(id), err = q('so-error');
    const asunto = q('so-asunto').value.trim(), detalle = q('so-detalle').value.trim(), tipo = q('so-tipo').value;
    if (!asunto) { err.textContent = 'Escribe el asunto.'; q('so-asunto').focus(); return; }
    if (!detalle) { err.textContent = 'Cuéntanos qué pasó.'; q('so-detalle').focus(); return; }
    err.textContent = '';
    const texto = `Hola, escribo desde Control de Gimnasio Advance (Advance Salud · Santa Juana).\n\nTipo: ${tipo}\nUrgencia: ${q('so-urgencia').value}\nAsunto: ${asunto}\n\n${detalle}\n\n— Datos del sistema —\n${textoDatosSistema()}`;
    if (medio === 'whatsapp') abrirWhatsApp(telWhatsapp(SOPORTE.whatsapp), texto);
    else {
      const a = document.createElement('a');
      a.href = `mailto:${SOPORTE.correo}?subject=${encodeURIComponent(`[${tipo}] ${asunto}`)}&body=${encodeURIComponent(texto)}`;
      document.body.appendChild(a); a.click(); a.remove();
    }
    avisar(medio === 'whatsapp' ? 'Se abrió WhatsApp con el mensaje listo para enviar.' : 'Se abrió el correo con el mensaje listo para enviar.');
  }
  // Copiar al portapapeles; en una dirección sin HTTPS (otro equipo del wifi) se usa el método antiguo.
  async function copiarTexto(texto, aviso) {
    try { await navigator.clipboard.writeText(texto); }
    catch (_) {
      const t = document.createElement('textarea'); t.value = texto; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (_) { /* nada */ } t.remove();
    }
    avisar(aviso);
  }

  // Ajustes (26-11, combinación de las opciones A y C): pestañas arriba y, en cada una, tarjetas de a dos como la
  // configuración de HiGestio (título, para qué sirve, los campos y su «Guardar»), con controles grandes: el aforo y el
  // aviso con botones − y +, el estado del local en grande y cada día del horario con su barra. Todas las pestañas están
  // en la página (las otras ocultas): cambiar de pestaña no pierde lo escrito, y cualquier «Guardar» guarda el gimnasio y
  // los horarios juntos. Las vistas anteriores quedaron en vistas descartadas.
  const PESTANAS_AJUSTES = [['gimnasio', 'Gimnasio'], ['horarios', 'Horarios'], ['equipo', 'Equipo'], ['puerta', 'Pantalla de la puerta'], ['respaldo', 'Respaldo'], ['soporte', 'Soporte']];
  const pctDia = t => { const [x, y] = String(t).split(':').map(Number); return Math.max(0, Math.min(100, ((x * 60 + y) - 360) / 1080 * 100)); };
  const barraHorario = h => h && h[0] && h[1] && h[0] < h[1] ? `<i style="left:${pctDia(h[0])}%;width:${Math.max(1, pctDia(h[1]) - pctDia(h[0]))}%"></i>` : '<em>no abre</em>';
  function pAjustes() {
    const a = A.estado.ajustes;
    const yo = A.usuario(A.estado.turno.usuarioId), esDueno = yo.rol === 'dueno';
    const tab = PESTANAS_AJUSTES.some(([k]) => k === vista.ajTab) ? vista.ajTab : 'gimnasio';
    const abierto = A.localAbierto(), man = A.aperturaManual(), h = A.horarioLocal();
    const detalle = man ? `${man.abierto ? 'Abierto' : 'Cerrado'} manualmente desde las <span class="num">${U.hhmm(man.desde)}</span>.`
      : abierto ? `Según el horario, hasta las <span class="num">${h[1]}</span>.` : h ? `Según el horario: hoy abre de <span class="num">${h[0]}</span> a <span class="num">${h[1]}</span>.` : 'Según el horario, hoy no abre.';
    const ligados = (A.estado.telefonos || []).filter(t => t.activo).length;
    const DIAS = [['semana', 'Lunes a viernes'], ['sabado', 'Sábado'], ['domingo', 'Domingo']];
    const tarjeta = (titulo, desc, cuerpo, pie) => `<section class="tarjeta ajc-card"><h2>${titulo}</h2><p class="ajc-desc">${desc}</p>${cuerpo}${pie ? `<div class="ajc-pie">${pie}</div>` : ''}</section>`;
    const guardar = '<button class="boton" data-accion="guardar-ajustes">Guardar</button>';
    const paso = (id, titulo, valor, unidad, min, max, ayuda) => `<div class="ajc-campo"><label for="${id}">${titulo}</label>
        <div class="ajc-fila-paso"><div class="ajc-paso"><button type="button" data-accion="aj-paso" data-para="${id}" data-d="-1" aria-label="${titulo}: menos">−</button><input id="${id}" type="number" min="${min}" max="${max}" value="${valor}"><button type="button" data-accion="aj-paso" data-para="${id}" data-d="1" aria-label="${titulo}: más">+</button></div><span class="ajc-unidad">${unidad}</span></div>
        <small>${ayuda}</small></div>`;
    const hora = (m, k, dia) => { const x = m.horario[k] || ['', ''], id = `h-${m.id}-${k}`;
      return `<span class="aj-hora"><input id="${id}-a" type="time" value="${x[0]}" aria-label="${esc(m.nombre)} · ${dia} · abre"><span class="aj-entre">a</span><input id="${id}-c" type="time" value="${x[1]}" aria-label="${esc(m.nombre)} · ${dia} · cierra"></span>`; };
    const panel = (k, html) => `<div class="aj-panel ajc-grilla" role="tabpanel" id="aj-p-${k}" aria-labelledby="aj-t-${k}"${k === tab ? '' : ' hidden'}>${html}</div>`;
    const usuarioTexto = u => `${u.rol === 'dueno' ? 'Superusuario · autoriza excepciones' : 'Recepción'} · entra como <span class="mono">${esc(usuarioDe(u))}</span>`;
    return `<div class="encabezado"><div><h1>Ajustes</h1><p class="suave">${esDueno ? '' : 'Para guardar cambios se pide la clave del administrador. '}${abierta('planes') ? 'Los precios y beneficios están en <a href="#planes">Planes</a>.' : ''}</p></div></div>
      <nav class="aj-pestanas" role="tablist" aria-label="Secciones de ajustes">${PESTANAS_AJUSTES.map(([k, t]) => `<button role="tab" id="aj-t-${k}" aria-controls="aj-p-${k}" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}" data-accion="aj-tab" data-tab="${k}">${t}</button>`).join('')}</nav>
      <div class="ajustes">
        ${panel('gimnasio',
          tarjeta('Capacidad', 'Cuántas personas pueden estar dentro al mismo tiempo y cuándo avisar a recepción de una estadía larga.',
            paso('a-aforo', 'Aforo máximo', a.aforo, 'personas', 1, 999, `con el aforo completo nadie más puede entrar · ahora hay <span class="num">${A.dentro()}</span> dentro`)
            + paso('a-horas', 'Aviso por estadía larga', a.horasAviso, 'horas', 1, 12, 'es solo un aviso, no cierra la visita'), guardar)
          + tarjeta('Estado del local', 'Se abre y se cierra según el horario Full. Para abrir antes o cerrar a mitad del día, usa el botón: pide la clave del administrador.',
            `<div class="ajc-estado${abierto ? ' si' : ''}"><i aria-hidden="true"></i><b>${abierto ? 'Abierto' : 'Cerrado'}</b></div><p class="ajc-detalle">${detalle}</p>
             <dl class="ajc-dl"><div><dt>Horario de hoy</dt><dd class="num">${h ? `${h[0]} a ${h[1]}` : 'no abre'}</dd></div><div><dt>Dentro ahora</dt><dd><span class="num">${A.dentro()}</span> de <span class="num">${a.aforo}</span></dd></div></dl>`,
            `<button class="boton secundario" data-accion="abrir-cerrar-local">${abierto ? 'Cerrar el gimnasio' : 'Abrir el gimnasio'}</button>`))}
        ${panel('horarios', a.modalidades.map(m => tarjeta(`Horario ${esc(m.nombre)}`,
            m.id === 'full' ? 'Es el horario del local: con él se abre y se cierra el gimnasio. Vacío = no abre ese día.' : `Solo para los planes ${esc(m.nombre)}: fuera de este horario no entran. Vacío = no abre ese día.`,
            `<div class="ajc-escala" aria-hidden="true"><span></span><span class="ajc-marcas"><span style="left:0%">06:00</span><span style="left:33.333%">12:00</span><span style="left:66.667%">18:00</span><span style="left:100%">24:00</span></span><span></span></div>
             <div class="ajc-dias">${DIAS.map(([k, dia]) => `<div class="ajc-dia${m.horario[k] ? '' : ' cerrado'}"><span>${dia}</span><span class="ajc-barra">${barraHorario(m.horario[k])}</span>${hora(m, k, dia)}</div>`).join('')}</div>`, guardar)).join(''))}
        ${panel('equipo',
          tarjeta('Usuarios', 'Quiénes usan el sistema y qué pueden hacer.', `<ul class="aj-equipo ajc-lista">${A.estado.usuarios.map(u => `<li>${avatar(u)}<span><b>${esc(u.nombre)}</b><small>${usuarioTexto(u)}</small></span></li>`).join('')}</ul>`, '')
          + tarjeta('Tu cuenta', 'Tu foto, tus datos y tu contraseña.', `<div class="ajc-cuenta">${avatar(yo, 'medio')}<span><b>${esc(yo.nombre)}</b><small>${yo.rol === 'dueno' ? 'Superusuario' : 'Recepción'} · sesión desde las <span class="num">${U.hhmm(A.estado.turno.desde)}</span></small></span></div>`,
            '<button class="boton secundario" data-accion="cerrar-sesion">Cerrar sesión</button><button class="boton" data-accion="mi-cuenta">Editar cuenta</button>'))}
        ${panel('puerta',
          tarjeta('Pantalla de la puerta', 'En una tablet junto a la entrada: quien tenga su teléfono ligado escanea el QR y marca por su cuenta.',
            sync.activo ? `<dl class="ajc-dl"><div><dt>Dirección en el wifi</dt><dd class="mono">${esc(sync.direccion)}</dd></div></dl>` : '<p class="ajc-detalle">Para usarla hay que abrir el sistema desde su servidor: <b>node servir.cjs</b> en la carpeta.</p>',
            sync.activo ? '<a class="boton secundario" href="puerta.html" target="_blank" rel="noopener">Abrir pantalla de la puerta</a>' : '')
          + tarjeta('Teléfonos ligados', 'Socios que marcan su entrada y salida con su teléfono en la puerta.',
            `<div class="ajc-cifra"><b class="num">${ligados}</b><span>${ligados === 1 ? 'teléfono ligado' : 'teléfonos ligados'}</span></div><p class="ajc-detalle">Para ligar uno: ficha del socio › «Ligar su teléfono».</p>`, ''))}
        ${panel('respaldo',
          tarjeta('Descargar respaldo', 'Una copia de todos los datos para guardarla en una memoria USB o en la nube. En este navegador se hace sola una vez al día.', '', '<button class="boton" data-accion="descargar-respaldo">Descargar respaldo</button>')
          + tarjeta('Cargar respaldo', 'Reemplaza los datos actuales por los de un respaldo. Úsalo solo para volver atrás.', '', '<label class="boton secundario" style="cursor:pointer">Cargar respaldo<input id="cargar-respaldo" type="file" accept="application/json" class="sr-only"></label>'))}
        ${panel('soporte', soporteHtml(tarjeta))}
      </div>`;
  }
  // Las barras del horario siguen lo que se escribe, antes de guardar.
  function conectarHorariosAjustes() {
    document.querySelectorAll('.ajc-dia').forEach(fila => {
      const [ab, ci] = fila.querySelectorAll('input[type=time]');
      const pintar = () => { fila.querySelector('.ajc-barra').innerHTML = barraHorario([ab.value, ci.value]); fila.classList.toggle('cerrado', !ab.value && !ci.value); };
      ab.addEventListener('input', pintar); ci.addEventListener('input', pintar);
    });
  }

  // Cambia de pestaña sin volver a dibujar (así no se pierde lo escrito en otra pestaña).
  function elegirPestanaAjustes(k, foco) {
    vista.ajTab = k;
    document.querySelectorAll('.aj-pestanas [role=tab]').forEach(b => { const si = b.dataset.tab === k; b.setAttribute('aria-selected', String(si)); b.tabIndex = si ? 0 : -1; if (si && foco) b.focus(); });
    document.querySelectorAll('.aj-panel').forEach(p => { p.hidden = p.id !== 'aj-p-' + k; });
  }
  // Flechas, Inicio y Fin para moverse entre pestañas.
  function conectarPestanasAjustes() {
    const barra = $('.aj-pestanas'); if (!barra) return;
    barra.addEventListener('keydown', e => {
      const ks = PESTANAS_AJUSTES.map(([k]) => k), i = ks.indexOf(vista.ajTab || 'gimnasio');
      const j = e.key === 'ArrowRight' ? (i + 1) % ks.length : e.key === 'ArrowLeft' ? (i - 1 + ks.length) % ks.length : e.key === 'Home' ? 0 : e.key === 'End' ? ks.length - 1 : -1;
      if (j < 0) return;
      e.preventDefault(); elegirPestanaAjustes(ks[j], true);
    });
  }

  function conDueno(motivo, accion) {
    const u = A.usuario(A.estado.turno.usuarioId);
    if (u.rol === 'dueno') return accion();
    ventanaClaveDueno(motivo, accion);
  }

  // ---------- Qué significa cada ícono (Recepción) ----------
  // Se despliega bajo el botón «i»; se cierra con la ×, con Esc, tocando fuera o tocando de nuevo el botón.
  function cerrarLeyenda(devolverFoco) {
    const l = $('#leyenda-iconos'); if (!l) return false;
    l.remove();
    const b = $('[data-accion=leyenda-iconos]'); if (b) { b.setAttribute('aria-expanded', 'false'); if (devolverFoco) b.focus(); }
    return true;
  }
  function alternarLeyenda(boton) {
    if (cerrarLeyenda()) return;
    const h = A.estado.ajustes.horasAviso;
    const fila = (marca, titulo, texto, clase = '') => `<li class="${clase}">${marca}<span><b>${titulo}</b><small>${texto}</small></span></li>`;
    const mov = (tipo, titulo, texto) => fila(`<span class="tm-punto" aria-hidden="true">${ICONO_MOV[tipo]}</span>`, titulo, texto, `tm ${tipo}`);
    const l = document.createElement('div');
    l.id = 'leyenda-iconos'; l.className = 'leyenda'; l.setAttribute('role', 'dialog'); l.setAttribute('aria-label', 'Qué significa cada ícono');
    l.innerHTML = `<header><b>Qué significa cada ícono</b><button class="cerrar-x" data-accion="cerrar-leyenda" aria-label="Cerrar">×</button></header>
      <h3>Movimientos de hoy</h3><ul>
        ${mov('entrada', 'Entró', 'se registró su entrada')}
        ${mov('salida', 'Salió', 'se registró su salida, o se cerró su visita al cerrar el local')}
        ${mov('alerta', 'No entró', 'no pudo entrar: plan vencido, sin pase, fuera de horario o aforo completo')}
        ${mov('regla', 'Fuera de regla', 'entró con la clave del administrador, o salió sin tener la entrada marcada')}
      </ul>
      <h3>Dentro ahora</h3><ul>
        ${fila('<span class="ley-cara largo" aria-hidden="true">AB</span>', 'Borde rojo', `lleva más de ${h} ${h === 1 ? 'hora' : 'horas'} dentro`)}
        ${fila('<span class="ley-cara recien" aria-hidden="true">AB</span>', 'Marco azul', 'acaba de pasar su QR')}
      </ul>
      <h3>Menú</h3><ul>
        ${fila('<span class="ley-globo num" aria-hidden="true">2</span>', 'Número rojo en Recepción', `cuántas personas llevan más de ${h} ${h === 1 ? 'hora' : 'horas'} dentro`)}
      </ul>`;
    document.body.appendChild(l);
    const r = boton.getBoundingClientRect(), ancho = l.offsetWidth;
    l.style.top = (r.bottom + 8) + 'px';
    l.style.maxHeight = Math.max(220, innerHeight - r.bottom - 16) + 'px';
    l.style.left = Math.max(8, Math.min(r.left, innerWidth - ancho - 8)) + 'px';
    boton.setAttribute('aria-expanded', 'true');
    l.querySelector('.cerrar-x').focus();
    l.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrarLeyenda(true); } else e.stopPropagation(); });
  }
  window.addEventListener('resize', () => cerrarLeyenda());

  // ---------- Menú de la cuenta ----------
  // Al tocar el usuario abajo en el menú lateral se despliega, a su derecha, quién es y dos opciones: Editar cuenta
  // (abre Mi cuenta) y Cerrar sesión. Va en el body con posición fija porque el menú lateral corta lo que sobresale.
  // Se cierra al elegir, con Esc, tocando fuera o al cambiar el tamaño de la ventana; las flechas recorren las opciones.
  function cerrarMenuCuenta(devolverFoco) {
    const m = $('#menu-cuenta'); if (!m) return false;
    m.remove();
    const b = $('.persona-turno'); if (b) { b.setAttribute('aria-expanded', 'false'); if (devolverFoco) b.focus(); }
    return true;
  }
  function alternarMenuCuenta(boton) {
    if (cerrarMenuCuenta()) return;
    const u = A.usuario(A.estado.turno.usuarioId), r = boton.getBoundingClientRect();
    const m = document.createElement('div');
    m.id = 'menu-cuenta'; m.className = 'menu-cuenta'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'Tu cuenta');
    m.innerHTML = `<div class="mc-quien">${avatar(u)}<span><b>${esc(u.nombre)}</b><small>${u.rol === 'dueno' ? 'Superusuario' : 'Recepción'} · desde <span class="num">${U.hhmm(A.estado.turno.desde)}</span></small></span></div>
      <button role="menuitem" data-accion="mc-editar">${icono('editar')}<span>Editar cuenta</span></button>
      <button role="menuitem" class="mc-salir" data-accion="mc-salir">${icono('salir')}<span>Cerrar sesión</span></button>`;
    document.body.appendChild(m);
    // A la derecha del menú lateral, con el borde de abajo a la altura del botón; si no cabe, sobre el botón.
    const ancho = m.offsetWidth, alto = m.offsetHeight;
    let left = r.right + 10, top = r.bottom - alto;
    if (left + ancho > innerWidth - 8) { left = Math.max(8, Math.min(r.left, innerWidth - ancho - 8)); top = r.top - alto - 8; }
    m.style.left = left + 'px'; m.style.top = Math.max(8, top) + 'px';
    boton.setAttribute('aria-expanded', 'true');
    const items = [...m.querySelectorAll('[role=menuitem]')];
    items[0].focus();
    m.addEventListener('keydown', e => {
      const i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrarMenuCuenta(true); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); }
      else if (e.key === 'Tab') cerrarMenuCuenta();
      else e.stopPropagation();
    });
  }
  window.addEventListener('resize', () => cerrarMenuCuenta());

  // ---------- Mi cuenta ----------
  // Quien está usando el sistema toca su nombre abajo en el menú (o «Mi cuenta» en Ajustes › Equipo) y cambia su
  // foto, sus datos y su contraseña. La contraseña son 4 números; la del dueño es también su clave para autorizar.
  function ventanaMiCuenta() {
    const u = A.usuario(A.estado.turno.usuarioId);
    let foto = u.foto || null;
    abrirVentana({
      titulo: 'Editar cuenta', ancho: 620,
      cuerpo: `<div class="cuenta-cabeza"><span id="cuenta-foto">${avatar(u, 'medio')}</span>
          <div class="cuenta-quien"><b>${esc(u.nombre)}</b><small>${u.rol === 'dueno' ? 'Superusuario · autoriza excepciones' : 'Recepción'} · sesión desde las <span class="num">${U.hhmm(A.estado.turno.desde)}</span></small>
            <div class="acciones"><label class="boton secundario chico" style="cursor:pointer">Subir foto<input id="cuenta-subir" type="file" accept="image/*" class="sr-only"></label>
              <button type="button" class="enlace" id="cuenta-quitar"${foto ? '' : ' hidden'}>Quitar foto</button></div></div></div>
        <h3 class="cuenta-titulo">Mis datos</h3>
        <div class="grilla-campos">
          <label class="campo"><span>Nombre</span><input id="c-nombre" type="text" value="${esc(u.nombre)}" autocomplete="name"></label>
          <label class="campo"><span>Usuario para entrar</span><input id="c-usuario" type="text" value="${esc(usuarioDe(u))}" autocomplete="username" autocapitalize="none" spellcheck="false"><small>letras o números, sin tildes ni espacios</small></label>
          <label class="campo"><span>Teléfono</span><input id="c-telefono" type="tel" value="${esc(u.telefono || '')}" placeholder="+56 9 1234 5678" autocomplete="tel"></label>
          <label class="campo"><span>Correo</span><input id="c-correo" type="email" value="${esc(u.correo || '')}" placeholder="nombre@correo.cl" autocomplete="email"></label>
        </div>
        <h3 class="cuenta-titulo">Contraseña</h3>
        <div id="cuenta-pedir" class="cuenta-pedir"><p class="suave">Son 4 dígitos${u.rol === 'dueno' ? ' y también es tu clave para autorizar excepciones' : ''}.</p>
          <button type="button" class="boton secundario chico" id="cuenta-nueva-clave">Solicitar nueva contraseña</button></div>
        <div id="cuenta-clave" class="grilla-campos tres" hidden>
          <label class="campo"><span>Contraseña actual</span><input id="c-actual" type="password" inputmode="numeric" maxlength="4" autocomplete="current-password"></label>
          <label class="campo"><span>Nueva · 4 dígitos</span><input id="c-nueva" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label>
          <label class="campo"><span>Repite la nueva</span><input id="c-repite" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label>
        </div>
        <p id="cuenta-error" class="error-campo" role="alert"></p>`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="cuenta-ok">Guardar</button>`,
      alAbrir: v => {
        const q = s => v.querySelector(s);
        const pintar = () => { q('#cuenta-foto').innerHTML = avatar({ nombre: q('#c-nombre').value.trim() || u.nombre, foto }, 'medio'); q('#cuenta-quitar').hidden = !foto; };
        q('#cuenta-subir').addEventListener('change', e => {
          const archivo = e.target.files[0]; if (!archivo) return;
          const img = new Image();
          // Foto cuadrada de 240 px: liviana para guardarla con los datos.
          img.onload = () => {
            const c = document.createElement('canvas'), lado = 240, r = Math.max(lado / img.width, lado / img.height);
            c.width = c.height = lado;
            c.getContext('2d').drawImage(img, (lado - img.width * r) / 2, (lado - img.height * r) / 2, img.width * r, img.height * r);
            foto = c.toDataURL('image/jpeg', .85); URL.revokeObjectURL(img.src); q('#cuenta-error').textContent = ''; pintar();
          };
          img.onerror = () => { q('#cuenta-error').textContent = 'Ese archivo no es una imagen.'; };
          img.src = URL.createObjectURL(archivo);
          e.target.value = '';
        });
        q('#cuenta-quitar').addEventListener('click', () => { foto = null; pintar(); });
        q('#c-nombre').addEventListener('input', () => { if (!foto) pintar(); });
        q('#cuenta-nueva-clave').addEventListener('click', () => { q('#cuenta-pedir').hidden = true; q('#cuenta-clave').hidden = false; q('#c-actual').focus(); });
        const guardar = () => {
          const error = (t, sel) => { q('#cuenta-error').textContent = t; if (sel) q(sel).focus(); };
          const actual = q('#c-actual').value, nueva = q('#c-nueva').value, repite = q('#c-repite').value;
          const correo = q('#c-correo').value.trim();
          if (!q('#c-nombre').value.trim()) return error('Escribe tu nombre.', '#c-nombre');
          if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return error('Revisa el correo: debe tener el formato nombre@correo.cl.', '#c-correo');
          const cambiaClave = !q('#cuenta-clave').hidden && !!(actual || nueva || repite);
          if (cambiaClave) {
            if (actual !== u.pin) return error(actual ? 'La contraseña actual no es correcta.' : 'Escribe tu contraseña actual.', '#c-actual');
            if (!/^\d{4}$/.test(nueva)) return error('La nueva contraseña debe tener 4 dígitos.', '#c-nueva');
            if (nueva === actual) return error('La nueva contraseña es igual a la actual.', '#c-nueva');
            if (nueva !== repite) return error('La nueva contraseña no coincide al repetirla.', '#c-repite');
          }
          try {
            A.editarUsuario(u.id, { nombre: q('#c-nombre').value, usuario: q('#c-usuario').value, telefono: q('#c-telefono').value, correo, foto });
            if (cambiaClave) A.cambiarClave(u.id, actual, nueva);
          } catch (err) { return error(err.message, err.message.includes('usuario') ? '#c-usuario' : null); }
          cerrarVentana(); render(); avisar(cambiaClave ? 'Tus datos y tu nueva contraseña quedaron guardados.' : 'Tus datos quedaron guardados.');
        };
        q('#cuenta-ok').addEventListener('click', guardar);
        v.querySelectorAll('input:not([type=file])').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') guardar(); }));
      },
    });
  }

  // ---------- Abrir o cerrar el gimnasio ----------
  // El logo del menú es un botón: abre o cierra el gimnasio a mano, siempre con la clave del administrador (el dueño),
  // aunque quien esté usando el sistema sea el dueño. Lo manual dura hasta el siguiente cambio del horario.
  function cuandoTexto(d) {
    const f = U.fechaISO(d), t = U.hhmm(d.toISOString()), manana = U.fechaISO(new Date(Date.now() + 86400000));
    if (t === '00:00' && f === manana) return 'medianoche';
    return f === hoy() ? `hoy a las ${t}` : f === manana ? `mañana a las ${t}` : `el ${['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getDay()]} a las ${t}`;
  }
  function ventanaAbrirCerrar() {
    const abrir = !A.localAbierto(), m = A.aperturaManual(), pa = A.planApertura(abrir), h = A.horarioLocal();
    const quien = m && A.usuario(m.autorizo), dentro = A.dentro();
    const ahora = m ? `${m.abierto ? 'Abierto' : 'Cerrado'} manualmente desde las <span class="num">${U.hhmm(m.desde)}</span>${quien ? `, autorizó ${esc(quien.nombre)}` : ''}.`
      : abrir ? `Cerrado por horario · ${h ? `hoy abre de <span class="num">${h[0]}</span> a <span class="num">${h[1]}</span>` : 'hoy no abre'}.`
      : `Abierto por horario hasta las <span class="num">${h[1]}</span>.`;
    const queda = pa.vuelve ? `Vuelve al horario normal${abrir && h ? `: abierto hasta las <span class="num">${h[1]}</span>` : ''}.`
      : abrir ? `Entran los socios Full y los pases Full hasta ${cuandoTexto(pa.hasta) === 'medianoche' ? 'medianoche' : `las <span class="num">${U.hhmm(pa.hasta.toISOString())}</span>`}, o hasta que lo cierres. Los socios Diurno siguen con su horario.`
      : `Nadie entra, ni en recepción ni con el teléfono, hasta que lo abras o hasta la próxima apertura: ${cuandoTexto(pa.hasta)}.${dentro ? ` ${dentro === 1 ? 'La persona que está dentro sigue dentro' : `Las <span class="num">${dentro}</span> personas que están dentro siguen dentro`}; el cierre del local está en Cierre del día.` : ''}`;
    abrirVentana({
      titulo: abrir ? 'Abrir el gimnasio' : 'Cerrar el gimnasio', ancho: 480,
      cuerpo: `<dl class="ac-estado"><div><dt>Ahora</dt><dd>${ahora}</dd></div><div><dt>${abrir ? 'Si lo abres' : 'Si lo cierras'}</dt><dd>${queda}</dd></div></dl>
        <label class="campo"><span>Clave del administrador</span><input id="ac-clave" type="password" inputmode="numeric" maxlength="4" autocomplete="off" autofocus></label>
        <p id="ac-error" class="error-campo" role="alert"></p>`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton${abrir ? '' : ' peligro'}" id="ac-ok">${abrir ? 'Abrir el gimnasio' : 'Cerrar el gimnasio'}</button>`,
      alAbrir: v => {
        const ok = () => {
          const d = A.claveDueno(v.querySelector('#ac-clave').value);
          if (!d) { v.querySelector('#ac-error').textContent = 'La clave no es la del administrador.'; v.querySelector('#ac-clave').value = ''; v.querySelector('#ac-clave').focus(); return; }
          const r = A.abrirCerrarLocal(abrir, d.id);
          cerrarVentana(); render();
          avisar(r.vuelve ? `Gimnasio ${abrir ? 'abierto' : 'cerrado'}: vuelve al horario normal.` : abrir ? `Gimnasio abierto manualmente hasta ${cuandoTexto(r.hasta) === 'medianoche' ? 'medianoche' : `las ${U.hhmm(r.hasta.toISOString())}`}.` : `Gimnasio cerrado hasta que lo abras o hasta ${cuandoTexto(r.hasta)}.`);
        };
        v.querySelector('#ac-ok').addEventListener('click', ok);
        v.querySelector('#ac-clave').addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
      },
    });
  }

  // ---------- Planes ----------
  // Tarjetas de precio, como una hoja de precios (pedido del 26-11 con una imagen de referencia), en los colores del
  // sistema: cada plan en una tarjeta blanca con su nombre grande, la píldora azul noche con el precio y un panel
  // celeste claro con lo que incluye (✓) y lo que no (✗); todas iguales (pedido del 26-11). La del mejor precio al mes
  // va destacada, más alta y con lo verde (borde, cinta, píldora y marcas). Los especiales van en una segunda fila,
  // con su requisito. Arriba se elige la modalidad (Full o Diurno): el
  // indicador se desliza y los precios cuentan hasta el valor nuevo. Al llegar a la página las tarjetas suben una tras
  // otra y las marcas se dibujan. Es informativa; «Editar plan» y «Editar pase y beneficios» abren una ventana (clave
  // del dueño si no lo es). La vista anterior (fichas de a cuatro) quedó en vistas descartadas.
  const MARCA_SI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg>';
  const MARCA_NO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 7.5l9 9M16.5 7.5l-9 9" pathLength="1"/></svg>';
  const MARCA_REQ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16H7zM10 9h4M10 13h4" pathLength="1"/></svg>';
  const durPlan = pl => `${pl.meses} ${pl.meses === 1 ? 'mes' : 'meses'}`;
  function modPlanes() {
    const mods = A.estado.ajustes.modalidades;
    return mods.some(m => m.id === vista.planesMod) ? vista.planesMod : mods[0].id;
  }
  function tarjetaPlan(pl, i, destacada) {
    const a = A.estado.ajustes, b = a.beneficios, mod = modPlanes(), m = A.modalidad(mod);
    const v = pl.precios[mod], mes = v != null && pl.meses > 1 ? Math.round(v / pl.meses) : null;
    const mensual = A.plan('mensual'), base = !pl.especial && mensual && mensual.precios[mod];
    const ahorro = mes && base != null ? base * pl.meses - v : 0;
    const otras = a.modalidades.filter(x => x.id !== mod && pl.precios[x.id] != null).map(x => x.nombre);
    const n = A.estado.personas.filter(p => !p.eliminado && p.plan === pl.id && A.vigencia(p).estado === 'vigente').length;
    const items = [
      pl.requisito ? ['req', esc(pl.requisito)] : null,
      pl.examenObligatorio ? [true, `Examen médico de ingreso obligatorio${pl.meses >= 3 ? ', gratis' : ` · <span class="num">${U.pesos(b.examen)}</span>`}`]
        : pl.meses >= 3 ? [true, 'Examen médico de ingreso gratis'] : [false, `Examen médico de ingreso · <span class="num">${U.pesos(b.examen)}</span> aparte`],
      pl.controles ? [true, `<span class="num">${pl.controles}</span> ${pl.controles === 1 ? 'control médico' : 'controles médicos'}${pl.controlMes ? `, a los <span class="num">${pl.controlMes}</span> meses` : ''}`] : [false, 'Controles médicos'],
      pl.cuotas > 1 ? [true, `Paga en hasta <span class="num">${pl.cuotas}</span> cuotas`] : [false, 'Pago en cuotas'],
      pl.congelamiento ? [true, `Congela hasta <span class="num">${pl.congelamiento}</span> días`] : [false, 'Congelamiento'],
      pl.especial ? null : [true, `Preinscripción <span class="num">${b.preinscripcion}%</span> o Dúo <span class="num">${b.duo}%</span>`],
    ].filter(Boolean);
    return `<article class="tp${destacada ? ' destacada' : ''}${v == null ? ' apagada' : ''}" data-grupo="${pl.especial ? 'especiales' : 'generales'}" style="--i:${i}">
        ${destacada ? '<span class="tp-cinta">Mejor precio al mes</span>' : ''}
        <h3 class="tp-nombre">${esc(pl.nombre)}</h3>
        <p class="tp-dura">${durPlan(pl)}</p>
        <div class="tp-pildora">${v == null ? `<b>Solo ${esc(otras.join(' y ') || 'otra modalidad')}</b>`
          : `<b class="num" data-precio="${pl.id}" data-valor="${v}">${U.pesos(v)}</b><span> / ${pl.meses === 1 ? 'mes' : durPlan(pl)}</span>`}</div>
        <div class="tp-panel">
          <p class="tp-mes">${v == null ? `No existe en ${esc(m.nombre)}` : mes ? `<span class="num">${U.pesos(mes)}</span> al mes${ahorro > 0 ? ` · ahorra <span class="num">${U.pesos(ahorro)}</span>` : ''}` : `Horario ${esc(m.nombre)}`}</p>
          <ul class="tp-lista">${items.map(([si, t], j) => `<li class="${si === 'req' ? 'req' : si ? 'si' : 'no'}" style="--j:${j}"${si === 'req' ? ` title="Requisito: ${t}"` : ''}>${si === 'req' ? MARCA_REQ : si ? MARCA_SI : MARCA_NO}<span>${si === 'req' ? `<b>Requisito:</b> ${t}` : t}</span></li>`).join('')}</ul>
        </div>
        <footer class="tp-pie"><small>${n ? `<b class="num">${n}</b> ${n === 1 ? 'socio vigente' : 'socios vigentes'}` : 'Sin socios vigentes'}</small>
          <button class="tp-boton" data-accion="editar-plan" data-id="${pl.id}">Editar plan</button></footer>
      </article>`;
  }
  function tarjetasPlanesHtml() {
    const a = A.estado.ajustes, mod = modPlanes();
    const generales = a.planes.filter(p => !p.especial), especiales = a.planes.filter(p => p.especial);
    // Destacada: el general con el menor precio al mes en la modalidad elegida.
    const conMes = generales.filter(p => p.precios[mod] != null).map(p => [p.id, p.precios[mod] / p.meses]).sort((x, y) => x[1] - y[1]);
    const mejor = conMes.length > 1 ? conMes[0][0] : null;
    const grupo = (k, titulo, n) => `<button role="tab" data-accion="tp-ir" data-grupo="${k}" aria-selected="${k === 'generales'}">${titulo}<span class="cuenta num">${n}</span></button>`;
    return `<div class="tp-carr-barra">
        <div class="tp-grupos" role="tablist" aria-label="Grupo de planes"><span class="tp-grupos-marca" aria-hidden="true"></span>${grupo('generales', 'Planes generales', generales.length)}${grupo('especiales', 'Planes especiales', especiales.length)}</div>
      </div>
      <div class="tp-pista" id="tp-pista" tabindex="0" aria-roledescription="carrusel" aria-label="Planes · usa las flechas para ver más">${generales.map((p, i) => tarjetaPlan(p, i, p.id === mejor)).join('')}${especiales.map((p, i) => tarjetaPlan(p, generales.length + i, false)).join('')}</div>
      <div class="tp-puntos" id="tp-puntos" aria-hidden="true"></div>`;
  }
  function pPlanes() {
    const a = A.estado.ajustes, mod = modPlanes(), b = a.beneficios;
    const idx = a.modalidades.findIndex(m => m.id === mod);
    return `<div class="encabezado"><div><h1>Planes</h1><p class="suave">Precios con IVA · todos los planes son de uso libre, sin límite de días. Es lo que se cobra en Recepción y en Pagos.</p></div>
        <div class="acciones"><div class="seg-mod" role="radiogroup" aria-label="Modalidad" style="--pos:${idx};--n:${a.modalidades.length}"><span class="seg-indicador" aria-hidden="true"></span>
          ${a.modalidades.map(m => `<button role="radio" aria-checked="${m.id === mod}" data-accion="planes-mod" data-mod="${m.id}">${esc(m.nombre)}</button>`).join('')}</div></div></div>
      <section class="tarjeta tp-resumen">
        <div><span>Horario <span id="tp-mod-nombre">${esc(A.modalidad(mod).nombre)}</span></span><b id="tp-horario">${esc(A.textoHorario(mod))}</b></div>
        <div><span>Pase diario · solo el día</span><b>${a.modalidades.map(m => `${esc(m.nombre)} <span class="num">${U.pesos(a.paseDiario[m.id])}</span>`).join(' · ')}</b></div>
        <div><span>Beneficios · no se acumulan</span><b>Preinscripción <span class="num">${b.preinscripcion}%</span> · Dúo <span class="num">${b.duo}%</span> · Examen <span class="num">${U.pesos(b.examen)}</span></b></div>
        <button class="boton secundario chico" data-accion="editar-pase-beneficios">Editar pase y beneficios</button>
      </section>
      <div id="tp-zona" class="tp-zona${vista.llego ? ' entrar' : ''}">${tarjetasPlanesHtml()}</div>`;
  }
  // Carrusel: una página = las tarjetas que caben a lo ancho. Las flechas dan la vuelta (después de la última vuelve a
  // la primera), las pestañas llevan al primer plan de su grupo y las flechas del teclado mueven cuando la fila tiene el foco.
  function infoCarrusel() {
    const p = $('#tp-pista'); if (!p) return null;
    const cards = [...p.querySelectorAll('.tp')]; if (!cards.length) return null;
    const paso = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : p.clientWidth;
    const porPagina = Math.max(1, Math.round((p.clientWidth + 22) / paso));
    const paginas = Math.max(1, Math.ceil(cards.length / porPagina));
    const max = p.scrollWidth - p.clientWidth;
    const actual = p.scrollLeft >= max - 4 ? paginas - 1 : Math.min(paginas - 1, Math.round(p.scrollLeft / (paso * porPagina)));
    return { p, cards, paso, porPagina, paginas, actual, max };
  }
  const movimientoSuave = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  function irPaginaPlanes(n) {
    const c = infoCarrusel(); if (!c) return;
    const k = ((n % c.paginas) + c.paginas) % c.paginas;
    c.p.scrollTo({ left: Math.min(k * c.porPagina * c.paso, c.max), behavior: movimientoSuave() });
  }
  // La píldora azul se pone detrás de la opción elegida (y se desliza hasta ella, salvo la primera vez).
  function moverMarcaGrupos() {
    const g = $('.tp-grupos'), m = g && g.querySelector('.tp-grupos-marca'), b = g && g.querySelector('[role=tab][aria-selected=true]');
    if (!m || !b) return;
    m.style.width = b.offsetWidth + 'px'; m.style.height = b.offsetHeight + 'px';
    m.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`;
    if (!g.classList.contains('lista')) requestAnimationFrame(() => g.classList.add('lista'));
  }
  // Ir a un grupo: las tarjetas que se ven salen hacia el lado, el carrusel salta al grupo y sus tarjetas entran una
  // tras otra desde el otro lado (si el equipo pide menos movimiento, solo salta).
  let cambioDeGrupo = null;
  function irGrupoPlanes(grupo) {
    const c = infoCarrusel(); if (!c) return;
    const card = c.cards.find(x => x.dataset.grupo === grupo); if (!card) return;
    const destino = Math.min(card.offsetLeft - c.cards[0].offsetLeft, c.max);
    document.querySelectorAll('.tp-grupos [role=tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.grupo === grupo)));
    moverMarcaGrupos();
    if (Math.abs(destino - c.p.scrollLeft) < 4) return;
    const saltar = () => { c.p.style.scrollBehavior = 'auto'; c.p.scrollLeft = destino; c.p.style.scrollBehavior = ''; };
    if (movimientoSuave() === 'auto') { saltar(); return; }
    clearTimeout(cambioDeGrupo);
    const zona = $('#tp-zona'); if (zona) zona.classList.remove('entrar');
    c.p.classList.remove('tp-llega');
    c.p.style.setProperty('--dir', destino > c.p.scrollLeft ? 1 : -1);
    // Solo salen las tarjetas que están a la vista (las vecinas, al moverse, se asomaban por el borde).
    const base0 = c.cards[0].offsetLeft;
    c.cards.forEach(x => { const d = x.offsetLeft - base0 - c.p.scrollLeft; x.classList.toggle('tp-se-va', d > -c.paso / 2 && d < c.p.clientWidth - c.paso / 2); });
    c.p.classList.add('tp-sale');
    cambioDeGrupo = setTimeout(() => {
      c.p.classList.remove('tp-sale');
      saltar();
      const base = c.cards[0].offsetLeft;
      // Solo se animan las tarjetas que se van a ver: las de afuera, al entrar desplazadas, se asomaban por el borde.
      c.cards.forEach(x => { const d = x.offsetLeft - base - destino; x.style.setProperty('--k', Math.max(0, Math.round(d / c.paso))); x.classList.toggle('tp-entra', d > -c.paso / 2 && d < c.p.clientWidth - c.paso / 2); });
      void c.p.offsetWidth;
      c.p.classList.add('tp-llega');
      cambioDeGrupo = setTimeout(() => c.p.classList.remove('tp-llega'), 1400);
    }, 190);
  }
  function pintarCarrusel() {
    const c = infoCarrusel(); if (!c) return;
    const puntos = $('#tp-puntos');
    if (puntos && puntos.children.length !== c.paginas) puntos.innerHTML = Array.from({ length: c.paginas }, (_, i) => `<button type="button" data-accion="tp-pagina" data-n="${i}" tabindex="-1"></button>`).join('');
    if (puntos) [...puntos.children].forEach((b, i) => b.setAttribute('aria-current', String(i === c.actual)));
    const primera = c.cards[Math.min(c.cards.length - 1, Math.round((c.p.scrollLeft >= c.max - 4 ? c.max : c.p.scrollLeft) / c.paso))];
    const grupo = c.p.scrollLeft >= c.max - 4 && c.max > 0 ? c.cards[c.cards.length - 1].dataset.grupo : primera.dataset.grupo;
    if (c.p.classList.contains('tp-sale')) return;
    document.querySelectorAll('.tp-grupos [role=tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.grupo === grupo)));
    moverMarcaGrupos();
  }
  function conectarCarruselPlanes(volverA) {
    const p = $('#tp-pista'); if (!p) return;
    if (volverA) { p.style.scrollBehavior = 'auto'; p.scrollLeft = volverA; p.style.scrollBehavior = ''; }
    let pendiente = false;
    p.addEventListener('scroll', () => { if (pendiente) return; pendiente = true; requestAnimationFrame(() => { pendiente = false; pintarCarrusel(); }); }, { passive: true });
    p.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault(); e.stopPropagation();
      const c = infoCarrusel(); if (c) irPaginaPlanes(c.actual + (e.key === 'ArrowRight' ? 1 : -1));
    });
    pintarCarrusel();
    // Cuando terminan de cargar las letras, las opciones pueden cambiar de ancho: la píldora se vuelve a poner.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moverMarcaGrupos);
  }
  window.addEventListener('resize', () => { if (vista.ruta === 'planes') pintarCarrusel(); });
  // Los precios cuentan desde el valor anterior (o desde 0 al llegar) hasta el nuevo.
  function contarPrecios(antes = {}) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const els = [...document.querySelectorAll('#tp-zona [data-precio]')];
    const t0 = performance.now(), dura = 650, suave = x => 1 - Math.pow(1 - x, 3);
    const paso = t => {
      const k = Math.min(1, (t - t0) / dura);
      els.forEach(e => { const hasta = Number(e.dataset.valor), desde = antes[e.dataset.precio] ?? 0; e.textContent = U.pesos(Math.round((desde + (hasta - desde) * suave(k)) / 10) * 10); });
      if (k < 1) requestAnimationFrame(paso); else els.forEach(e => { e.textContent = U.pesos(Number(e.dataset.valor)); });
    };
    requestAnimationFrame(paso);
  }
  function cambiarModPlanes(mod) {
    const antes = {};
    document.querySelectorAll('#tp-zona [data-precio]').forEach(e => { antes[e.dataset.precio] = Number(e.dataset.valor); });
    vista.planesMod = mod;
    const a = A.estado.ajustes, idx = a.modalidades.findIndex(m => m.id === mod), seg = $('.seg-mod');
    if (seg) { seg.style.setProperty('--pos', idx); seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', String(x.dataset.mod === mod))); }
    $('#tp-mod-nombre').textContent = A.modalidad(mod).nombre;
    $('#tp-horario').textContent = A.textoHorario(mod);
    const zona = $('#tp-zona');
    zona.classList.remove('entrar');
    const volverA = ($('#tp-pista') || {}).scrollLeft || 0;
    zona.innerHTML = tarjetasPlanesHtml();
    conectarCarruselPlanes(volverA);
    zona.querySelectorAll('.tp').forEach(c => c.classList.add('cambia'));
    contarPrecios(antes);
  }

  // Editar un plan: nombre, precios por modalidad (vacío = no existe), requisito, examen obligatorio, controles,
  // cuotas y congelamiento. Vale para los próximos cobros; lo ya cobrado no cambia.
  function ventanaEditarPlan(id) {
    const a = A.estado.ajustes, pl = A.plan(id);
    abrirVentana({
      titulo: `Editar plan · ${esc(pl.nombre)}`, ancho: 640,
      cuerpo: `<div class="grilla-campos">
          <label class="campo todo"><span>Nombre</span><input id="ep-nombre" type="text" value="${esc(pl.nombre)}"></label>
          ${a.modalidades.map(m => `<label class="campo"><span>Precio ${esc(m.nombre)}</span><span class="con-pesos"><input id="ep-${m.id}" type="number" min="0" step="10" value="${pl.precios[m.id] ?? ''}" placeholder="No existe"></span><small>vacío = no existe en ${esc(m.nombre)}</small></label>`).join('')}
          ${pl.especial ? `<label class="campo todo"><span>Requisito</span><input id="ep-req" type="text" value="${esc(pl.requisito || '')}" placeholder="Sin requisito"><small>recepción lo marca como revisado al cobrar</small></label>` : ''}
          <label class="campo"><span>Controles médicos incluidos</span><input id="ep-ctl" type="number" min="0" max="6" value="${pl.controles || 0}"><small>0 = no incluye</small></label>
          <label class="campo"><span>Paga en hasta</span><input id="ep-cuo" type="number" min="1" max="12" value="${pl.cuotas || 1}"><small>cuotas · 1 = al contado</small></label>
          <label class="campo"><span>Congelamiento</span><input id="ep-cong" type="number" min="0" max="90" value="${pl.congelamiento || 0}"><small>días · 0 = no incluye</small></label>
          <label class="check todo"><input id="ep-exob" type="checkbox"${pl.examenObligatorio ? ' checked' : ''}> Examen médico de ingreso obligatorio</label>
        </div>
        <p class="suave ep-nota">Dura ${durPlan(pl)}. Los cambios valen para los próximos cobros; lo ya cobrado no cambia.</p>
        <p id="ep-error" class="error-campo" role="alert"></p>`,
      pie: '<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="ep-ok">Guardar plan</button>',
      alAbrir: v => {
        const q = s => v.querySelector(s);
        const ok = () => {
          const error = (t, sel) => { q('#ep-error').textContent = t; if (sel) q(sel).focus(); };
          const nombre = q('#ep-nombre').value.trim();
          const precios = {};
          a.modalidades.forEach(m => { const x = q(`#ep-${m.id}`).value; precios[m.id] = x === '' ? null : Math.max(0, Math.round(Number(x) || 0)); });
          if (!nombre) return error('Escribe el nombre del plan.', '#ep-nombre');
          if (a.modalidades.every(m => precios[m.id] == null)) return error(`Escribe el precio en ${a.modalidades.map(m => m.nombre).join(' o ')}.`, `#ep-${a.modalidades[0].id}`);
          const entero = (sel, max) => Math.min(max, Math.max(0, Math.round(Number(q(sel).value) || 0)));
          pl.nombre = nombre; pl.precios = precios;
          if (q('#ep-req')) { const r = q('#ep-req').value.trim(); if (r) pl.requisito = r; else delete pl.requisito; }
          if (q('#ep-exob').checked) pl.examenObligatorio = true; else delete pl.examenObligatorio;
          const ctl = entero('#ep-ctl', 6), cuo = entero('#ep-cuo', 12), cong = entero('#ep-cong', 90);
          if (ctl) pl.controles = ctl; else delete pl.controles;
          if (cuo > 1) pl.cuotas = cuo; else delete pl.cuotas;
          if (cong) pl.congelamiento = cong; else delete pl.congelamiento;
          A.guardar(); cerrarVentana(); render(); avisar(`Plan ${esc(nombre)} guardado. Los próximos cobros usan estos valores.`);
        };
        q('#ep-ok').addEventListener('click', ok);
        v.querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); }));
      },
    });
  }
  function ventanaPaseBeneficios() {
    const a = A.estado.ajustes, b = a.beneficios;
    abrirVentana({
      titulo: 'Editar pase diario y beneficios', ancho: 560,
      cuerpo: `<h3 class="cuenta-titulo">Pase diario · vale solo por el día</h3>
        <div class="grilla-campos">${a.modalidades.map(m => `<label class="campo"><span>${esc(m.nombre)}</span><span class="con-pesos"><input id="pb-${m.id}" type="number" min="0" step="10" value="${a.paseDiario[m.id] ?? ''}" placeholder="No existe"></span></label>`).join('')}</div>
        <h3 class="cuenta-titulo">Beneficios · no se acumulan</h3>
        <div class="grilla-campos">
          <label class="campo"><span>Preinscripción</span><input id="pb-pre" type="number" min="0" max="100" value="${b.preinscripcion}"><small>% del primer mes</small></label>
          <label class="campo"><span>Plan Dúo / familiar</span><input id="pb-duo" type="number" min="0" max="100" value="${b.duo}"><small>% segunda persona</small></label>
          <label class="campo"><span>Examen de ingreso</span><span class="con-pesos"><input id="pb-examen" type="number" min="0" step="10" value="${b.examen}"></span><small>gratis desde el trimestral</small></label>
        </div>
        <p id="pb-error" class="error-campo" role="alert"></p>`,
      pie: '<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="pb-ok">Guardar</button>',
      alAbrir: v => {
        const q = s => v.querySelector(s);
        const ok = () => {
          const pase = {};
          a.modalidades.forEach(m => { const x = q(`#pb-${m.id}`).value; pase[m.id] = x === '' ? null : Math.max(0, Math.round(Number(x) || 0)); });
          if (a.modalidades.every(m => pase[m.id] == null)) { q('#pb-error').textContent = 'El pase diario necesita al menos un precio.'; q(`#pb-${a.modalidades[0].id}`).focus(); return; }
          const pct = s => Math.min(100, Math.max(0, Math.round(Number(q(s).value) || 0)));
          a.paseDiario = pase;
          a.beneficios = { preinscripcion: pct('#pb-pre'), duo: pct('#pb-duo'), examen: Math.max(0, Math.round(Number(q('#pb-examen').value) || 0)) };
          A.guardar(); cerrarVentana(); render(); avisar('Pase diario y beneficios guardados.');
        };
        q('#pb-ok').addEventListener('click', ok);
        v.querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); }));
      },
    });
  }

  // ---------- QR: credencial de cada socio ----------
  function svgQR(texto, px) {
    const q = window.QRCrear(texto);
    const borde = 4, total = q.tamano + borde * 2;
    let d = '';
    for (let y = 0; y < q.tamano; y++) for (let x = 0; x < q.tamano; x++) if (q.negro(x, y)) d += `M${x + borde} ${y + borde}h1v1h-1z`;
    return `<svg viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="Código QR"><rect width="${total}" height="${total}" fill="#fff"/><path d="${d}" fill="#0a0a0a"/></svg>`;
  }
  function descargarPNG(p) {
    const q = window.QRCrear(p.qr);
    const esc10 = 12, borde = 4, total = (q.tamano + borde * 2) * esc10;
    const c = document.createElement('canvas'); c.width = total; c.height = total + 70;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#0a0a0a';
    for (let y = 0; y < q.tamano; y++) for (let x = 0; x < q.tamano; x++) if (q.negro(x, y)) g.fillRect((x + borde) * esc10, (y + borde) * esc10, esc10, esc10);
    g.font = '700 26px Manrope, sans-serif'; g.textAlign = 'center'; g.fillText(p.nombre, total / 2, total + 34);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png'); a.download = `qr-${U.sinTildes(p.nombre).replace(/[^a-z0-9]+/g, '-')}.png`; a.click();
  }
  function imprimirCredencial(p) {
    const w = window.open('', '_blank', 'width=480,height=640');
    if (!w) { avisar('El navegador bloqueó la ventana para imprimir. Permite ventanas emergentes.'); return; }
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Credencial</title>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;700;800&display=swap">
      <style>body{margin:0;font-family:Manrope,system-ui,sans-serif;display:flex;justify-content:center;padding:24px}
      .cred{width:54mm;border:1.5px solid #0a0a0a;border-radius:4mm;padding:4mm;text-align:center}
      .cred .cred-logo{display:block;width:40mm;height:auto;margin:0 auto 3mm}.cred b{display:block;font:800 13pt Manrope,sans-serif;margin-top:2mm}.cred small{font-size:7.5pt;color:#444}
      svg{width:44mm;height:44mm}@media print{body{padding:0}}</style></head>
      <body><div class="cred"><img class="cred-logo" src="${LOGO_COMPROBANTE()}" alt="Advance Salud · Santa Juana">${svgQR(p.qr, 166)}<b>${esc(p.nombre)}</b><small>Muestra este código en recepción</small></div>
      <script>addEventListener('load',()=>setTimeout(()=>print(),100))<\/script></body></html>`);
    w.document.close();
  }
  function ventanaQR(id) {
    const p = A.persona(id);
    abrirVentana({
      titulo: 'Credencial QR',
      cuerpo: `<div style="display:grid;justify-items:center;gap:10px;text-align:center">
          <div style="border:1.5px solid var(--borde);border-radius:16px;padding:12px;background:#fff">${svgQR(p.qr, 220)}</div>
          <div><h2>${esc(p.nombre)}</h2><p class="suave num" style="margin-top:4px">Código ${esc(p.qr)}</p></div>
        </div>
        <p class="nota">Puedes enviárselo por WhatsApp como imagen o entregárselo impreso. Si lo pierde o lo presta, cámbialo: el anterior deja de servir.</p>`,
      pie: `<button class="boton secundario" id="qr-cambiar">Cambiar QR</button><button class="boton secundario" id="qr-png">Descargar imagen</button><button class="boton" id="qr-imprimir">Imprimir credencial</button>`,
      alAbrir: v => {
        v.querySelector('#qr-png').addEventListener('click', () => descargarPNG(p));
        v.querySelector('#qr-imprimir').addEventListener('click', () => imprimirCredencial(p));
        v.querySelector('#qr-cambiar').addEventListener('click', () => { A.cambiarQR(id); cerrarVentana(); ventanaQR(id); avisar('QR cambiado. El anterior ya no sirve.'); });
      },
    });
  }

  // ---------- QR en Recepción (idea E): el buscador también lee el QR ----------
  // El lector USB escribe el código en el buscador y aprieta Enter; la cámara se enciende desde la misma barra.
  // El QR decide solo: si está fuera, entrada; si está dentro hace menos de las horas del aviso, salida; si lleva
  // más, la entrada anterior queda «sin salida» y se marca una nueva. Si se equivoca, se corrige en el resultado.
  // El resultado queda arriba de «Movimientos de hoy» con sus botones para corregir. Si no puede entrar, se abre
  // su ficha con las opciones de siempre; si recepción lo deja sin resolver, queda anotado que no entró.
  // Cámara: usa el lector de QR del navegador si lo tiene (Chrome en Mac y Android). Si no lo tiene (Chrome en
  // Windows, Firefox, Safari), lee cada cuadro con jsQR (js/vendor/jsQR.js), que se carga recién al encenderla.
  const camara = { flujo: null, timer: null, detector: null, lienzo: null, leyendo: false };
  const puedeCamara = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  function cargarJsQR() {
    if (window.jsQR) return Promise.resolve();
    return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'js/vendor/jsQR.js'; s.onload = ok; s.onerror = mal; document.head.appendChild(s); });
  }
  let ultimoCodigo = { c: '', t: 0 };
  vista.resultadoQR = null;
  vista.pendienteQR = null;

  // Barra del mesón: el buscador (donde escribe el lector) y la cámara.
  function barraMeson() {
    return `<div class="barra-meson">
        <div class="buscador" role="search">${lupa}<label class="sr-only" for="q">Busca por nombre o RUT, o pasa el QR</label>
          <input id="q" type="search" placeholder="Buscar por nombre, RUT o QR" value="${esc(vista.q)}" autocomplete="off" aria-controls="zona"><kbd>F2</kbd></div>
        <button class="boton secundario boton-camara ${camara.flujo ? 'encendida' : ''}" data-accion="${camara.flujo ? 'apagar-camara' : 'encender-camara'}" aria-pressed="${!!camara.flujo}" title="${camara.flujo ? 'Apagar la cámara' : 'Leer el QR con la cámara'}"><i aria-hidden="true"></i>Cámara</button>
        <button class="boton secundario boton-simular" data-accion="simular-abrir" title="Para probar el sistema sin lector ni cámara">Simular QR</button>
      </div>
      ${camara.flujo ? `<div class="tarjeta visor-tira"><div class="visor-camara"><video id="video-qr" playsinline muted></video><span class="marco" aria-hidden="true"></span></div>
        <div><b>Cámara encendida</b><p class="suave" style="margin-top:2px">Acerca el QR al recuadro. Lo que lea aparece abajo.</p><button class="boton secundario chico" style="margin-top:10px" data-accion="apagar-camara">Apagar cámara</button></div></div>` : ''}`;
  }

  // Lee un código: 12 dígitos. `via` dice cómo llegó (cámara, lector o prueba). La cámara lee el mismo QR
  // varias veces por segundo, así que solo ahí se ignora el mismo código durante 4 segundos.
  function procesarCodigo(texto, via) {
    const r = leerCodigo(texto, via);
    if (r) r.via = via;
    return r;
  }
  function leerCodigo(texto, via) {
    const codigo = String(texto || '').replace(/\D/g, '');
    if (codigo.length !== 12) return { tipo: 'invalido' };
    if (via === 'cámara' && ultimoCodigo.c === codigo && Date.now() - ultimoCodigo.t < 4000) return null;
    ultimoCodigo = { c: codigo, t: Date.now() };
    const p = A.porQR(codigo);
    if (!p) return { tipo: 'desconocido' };
    const d = A.decidirEscaneo(p.id, 'auto');
    if (d.accion === 'reciente') return { tipo: 'reciente', p, desde: d.desde };
    if (d.accion === 'salida') {
      const r = A.registrarSalida(p.id);
      return r.tipo === 'sin-entrada' ? { tipo: 'sin-entrada', p } : { tipo: 'salida', p, estadia: r.estadia };
    }
    const ev = A.evaluarEntrada(p.id);
    if (ev.tipo === 'duplicado') return { tipo: 'reciente', p, desde: ev.desde };
    if (ev.tipo !== 'ok') return { tipo: 'bloqueado', p, decision: ev };
    const r = A.registrarEntrada(p.id, {});
    return { tipo: 'entrada', p, estadia: r.estadia, cerroVieja: r.cerroVieja };
  }

  // Quien pasó su QR y no pudo entrar queda pendiente en su ficha. Si recepción sigue con otra cosa sin
  // resolverlo (otro QR, Volver, otra sección), se anota «No entró» con el motivo, igual que «No entra».
  const MOTIVO_BLOQUEO = { vencido: 'Plan vencido', 'sin-plan': 'No pagó el pase diario', horario: 'Fuera de su horario', congelado: 'Plan congelado', aforo: 'Aforo completo' };
  function anotarPendienteQR(siguiente) {
    const x = vista.pendienteQR;
    if (!x) return;
    if (siguiente && siguiente.tipo === 'bloqueado' && siguiente.p.id === x.p.id) return; // la misma persona otra vez
    vista.pendienteQR = null;
    const ab = A.abiertaDe(x.p.id);
    if (ab && ab.entrada >= x.t) return; // al final entró
    if (A.estado.eventos.some(e => e.tipo === 'rechazo' && e.personaId === x.p.id && e.cuando >= x.t)) return; // ya quedó anotado
    const motivo = MOTIVO_BLOQUEO[x.decision.tipo] || 'Otro motivo';
    A.rechazar(x.p.id, motivo, 'al pasar su QR');
    avisar(`Anotado: ${esc(x.p.nombre)} no entró · ${esc(motivo)}`);
  }

  function mostrarEscaneo(res) {
    if (!res) return;
    anotarPendienteQR(res);
    vista.q = ''; vista.sel = 0;
    if (res.tipo === 'bloqueado') {
      vista.resultadoQR = null;
      vista.fichaId = res.p.id; vista.decision = Object.assign({ personaId: res.p.id }, res.decision);
      vista.pendienteQR = { p: res.p, decision: res.decision, t: new Date().toISOString() };
    } else {
      vista.resultadoQR = res; vista.fichaId = null; vista.decision = null;
    }
    if (vista.ruta !== 'recepcion') { location.hash = '#recepcion'; return; }
    const q = $('#q'); if (q) { q.value = ''; q.focus(); }
    refrescarZona(); refrescarDentro();
  }

  // Resultado del último QR, arriba de «Movimientos de hoy»: franja de color, la persona y cómo corregir.
  function resultadoQRHtml() {
    const r = vista.resultadoQR;
    const via = r.via === 'cámara' ? 'por QR · cámara' : r.via === 'lector' ? 'por QR · lector' : 'por QR · prueba';
    const cerrar = '<button class="res-cerrar" data-accion="qr-listo" aria-label="Cerrar el resultado" title="Cerrar (Esc)">×</button>';
    const banda = (tono, titulo, hora) => `<div class="res-banda ${tono}"><b>${titulo}</b>${hora ? `<span class="num">${hora}</span>` : ''}<span class="res-via">${via}</span>${cerrar}</div>`;
    if (r.tipo === 'invalido' || r.tipo === 'desconocido') {
      return `<div class="tarjeta res-qr" role="status">${banda('neutra', 'QR no reconocido')}<p class="res-texto">${r.tipo === 'invalido' ? 'Lo leído no es un código del gimnasio.' : 'Puede ser un QR antiguo que se cambió.'} Busca a la persona por nombre o RUT.</p></div>`;
    }
    const p = r.p;
    const cuerpo = (extra, botones) => `<div class="res-cuerpo">${avatar(p)}<div class="res-datos"><h2>${esc(p.nombre)}</h2><p class="suave num">${esc(p.rut)}</p><p>${textoPlan(p)}</p>${extra || ''}</div>${botones ? `<div class="res-botones">${botones}</div>` : ''}</div>`;
    const b = (accion, texto) => `<button class="boton secundario chico" data-accion="${accion}">${texto}</button>`;
    let h = '';
    if (r.tipo === 'entrada') h = banda('entra', 'Entrada', U.hhmm(r.estadia.entrada)) + cuerpo(`<p class="res-nota">Compara la cara con la foto.${r.cerroVieja ? ' Su entrada anterior quedó «sin salida».' : ''}</p>`, b('qr-deshacer', 'Deshacer') + b('qr-no-es', 'No es la persona') + b('qr-va-saliendo', 'No, está saliendo'));
    if (r.tipo === 'salida') h = banda('sale', 'Salida', U.hhmm(r.estadia.salida)) + cuerpo(`<p class="res-nota">Estuvo ${U.duracion(new Date(r.estadia.salida) - new Date(r.estadia.entrada))}.</p>`, b('qr-deshacer', 'Deshacer') + b('qr-esta-entrando', 'No, está entrando'));
    if (r.tipo === 'reciente') h = banda('neutra', 'Ya registrado') + cuerpo(`<p class="res-nota">Entró a las <span class="num">${U.hhmm(r.desde)}</span>. No se marcó de nuevo: una segunda lectura antes de ${A.SALIDA_RAPIDA} minutos no cuenta como salida.</p>`, A.abiertaDe(p.id) ? `<button class="boton secundario chico" data-accion="salida" data-id="${p.id}">Va saliendo</button>` : '');
    if (r.tipo === 'sin-entrada') h = banda('neutra', 'Salida sin entrada') + cuerpo('<p class="res-nota">No tenía una entrada registrada. Quedó anotado, sin inventar la hora.</p>');
    return `<div class="tarjeta res-qr" role="status">${h}</div>`;
  }

  async function encenderCamara() {
    if (!puedeCamara()) { avisar('El navegador solo permite usar la cámara en el mismo equipo (127.0.0.1) o con HTTPS. En este equipo, usa el lector USB.'); return; }
    camara.detector = null;
    if ('BarcodeDetector' in window) {
      try { if ((await window.BarcodeDetector.getSupportedFormats()).includes('qr_code')) camara.detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (_) { /* sin lector propio */ }
    }
    if (!camara.detector) { try { await cargarJsQR(); } catch (_) { avisar('No se pudo cargar el lector de QR (js/vendor/jsQR.js). Usa el lector USB.'); return; } }
    try { camara.flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }); }
    catch (_) { camara.flujo = null; avisar('No se pudo abrir la cámara. Revisa el permiso del navegador o si otro programa la está usando.'); return; }
    if (vista.ruta === 'recepcion') render(); else apagarCamara();
  }
  // Lee el QR del cuadro actual del video: con el lector del navegador o, si no hay, con jsQR sobre una copia
  // de hasta 640 px de ancho (más rápido y suficiente para un QR frente a la cámara).
  async function leerCuadro(v) {
    if (camara.detector) { const r = await camara.detector.detect(v); return r.length ? r[0].rawValue : null; }
    if (!window.jsQR || !v.videoWidth) return null;
    const ancho = Math.min(640, v.videoWidth), alto = Math.round(v.videoHeight * ancho / v.videoWidth);
    const lienzo = camara.lienzo || (camara.lienzo = document.createElement('canvas'));
    lienzo.width = ancho; lienzo.height = alto;
    const g = lienzo.getContext('2d', { willReadFrequently: true });
    g.drawImage(v, 0, 0, ancho, alto);
    const r = window.jsQR(g.getImageData(0, 0, ancho, alto).data, ancho, alto, { inversionAttempts: 'dontInvert' });
    return r ? r.data : null;
  }
  function conectarCamara() {
    const v = $('#video-qr');
    if (!v || !camara.flujo) return;
    v.srcObject = camara.flujo; v.play().catch(() => {});
    clearInterval(camara.timer);
    camara.timer = setInterval(async () => {
      if (camara.leyendo || ventanaAbierta() || v.readyState < 2) return;
      camara.leyendo = true;
      try { const t = await leerCuadro(v); if (t) mostrarEscaneo(procesarCodigo(t, 'cámara')); } catch (_) { /* cuadro sin QR */ }
      camara.leyendo = false;
    }, 300);
  }
  function apagarCamara() {
    clearInterval(camara.timer); camara.timer = null;
    if (camara.flujo) camara.flujo.getTracks().forEach(t => t.stop());
    camara.flujo = null;
  }

  // «Simular QR» (solo para probar la maqueta sin lector ni cámara): una ventana con cada persona, lo que pasará
  // si pasa su QR ahora y el botón «Pasar QR». Al pasarlo, la ventana se cierra y el resultado queda arriba.
  function quePasaraConQR(p) {
    const d = A.decidirEscaneo(p.id, 'auto');
    if (d.accion === 'reciente') return '<span class="suave">Ya registrado</span>';
    if (d.accion === 'salida') return '<span class="sis-azul">Salida</span>';
    const ev = A.evaluarEntrada(p.id);
    if (ev.tipo === 'ok') return ev.antigua ? 'Entrada <span class="suave">· la anterior queda sin salida</span>' : 'Entrada';
    if (ev.tipo === 'duplicado') return '<span class="suave">Ya registrado</span>';
    return `<span class="sis-rojo">No entra</span> <span class="suave">· ${({ vencido: 'plan vencido', 'sin-plan': 'no pagó el pase', horario: 'fuera de su horario', congelado: 'plan congelado', aforo: 'aforo completo' })[ev.tipo] || 'revisar'}</span>`;
  }
  function ventanaSimular() {
    const filas = q => {
      const t = U.sinTildes(q || ''), digitos = U.limpiarRut(q || '');
      const lista = A.estado.personas.filter(p => !p.eliminado).filter(p => !t || U.sinTildes(p.nombre).includes(t) || (digitos && U.limpiarRut(p.rut).includes(digitos)))
        .sort((a, b) => a.nombre.localeCompare(b.nombre));
      if (!lista.length) return '<p class="vacio" style="padding:16px">No hay nadie con ese nombre o RUT.</p>';
      return `<table class="tabla compacta"><thead><tr><th>Nombre</th><th class="sim-que">Si pasa su QR ahora</th><th><span class="sr-only">Pasar</span></th></tr></thead><tbody>${lista.map(p => { const que = quePasaraConQR(p); return `<tr>
        <td class="sim-nombre">${esc(p.nombre)}<span class="sim-que-movil">${que}</span></td><td class="sim-que">${que}</td>
        <td class="der"><button class="boton secundario chico" data-accion="simular-qr" data-qr="${esc(p.qr)}">Pasar QR</button></td></tr>`; }).join('')}</tbody></table>`;
    };
    abrirVentana({
      titulo: 'Simular QR',
      ancho: 620,
      cuerpo: `<p class="suave">Solo para probar el sistema sin lector ni cámara. Elige a alguien y se marca como si hubiera pasado su QR por el lector.</p>
        <label class="campo"><span>Buscar</span><input id="sim-q" type="search" placeholder="Nombre o RUT" autocomplete="off"></label>
        <div class="sim-lista" id="sim-lista">${filas('')}</div>`,
      alAbrir: v => { const q = v.querySelector('#sim-q'); q.addEventListener('input', () => { v.querySelector('#sim-lista').innerHTML = filas(q.value); }); },
    });
  }

  // Corregir lo que decidió el QR
  function cerrarResultadoQR(aviso) {
    vista.resultadoQR = null; ultimoCodigo = { c: '', t: 0 };
    refrescarZona(); refrescarDentro();
    if (aviso) avisar(aviso);
    const q = $('#q'); if (q) q.focus();
  }
  function qrDeshacer() {
    const r = vista.resultadoQR; if (!r) return;
    if (r.tipo === 'entrada') A.deshacerEntrada(r.estadia.id, r.cerroVieja && r.cerroVieja.id);
    if (r.tipo === 'salida') A.deshacerSalida(r.estadia.id);
    cerrarResultadoQR('Deshecho. Quedó anotado.');
  }

  // ---------- Ligar el teléfono del socio (una sola vez, en recepción) ----------
  let esperandoLigado = null;
  function ventanaLigar(id) {
    const p = A.persona(id);
    if (!sync.activo) {
      abrirVentana({ titulo: 'Ligar su teléfono', cuerpo: '<p>Para ligar teléfonos, el sistema tiene que estar abierto desde su servidor: en la carpeta, <b>node servir.cjs</b>, y entrar por la dirección que muestra.</p>', pie: '<button class="boton" data-accion="cerrar-ventana">Entendido</button>' });
      return;
    }
    const v = A.crearVinculo(id);
    const enlace = `${sync.direccion}/t.html?ligar=${v.codigo}`;
    esperandoLigado = { id, desde: new Date().toISOString() };
    abrirVentana({
      titulo: 'Ligar su teléfono',
      cuerpo: `<div id="ligar-cuerpo" style="display:grid;justify-items:center;gap:12px;text-align:center">
          <div style="border:1.5px solid var(--borde);border-radius:16px;padding:12px;background:#fff">${svgQR(enlace, 230)}</div>
          <p><b>${esc(p.nombre)}</b> escanea este código con la cámara de su teléfono y presiona «Sí, ligar este teléfono».</p>
          <p class="suave" style="font-size:13.5px">Sirve una sola vez y vence en 10 minutos. Si ya tenía otro teléfono ligado, ese deja de servir.</p>
          <p class="suave" role="status" id="ligar-estado">Esperando a que lo escanee…</p></div>`,
      pie: '<button class="boton secundario" data-accion="cerrar-ventana">Cerrar</button>',
      alCerrar: () => { esperandoLigado = null; },
    });
  }
  function revisarLigado() {
    if (!esperandoLigado) return;
    const t = A.telefonoDe(esperandoLigado.id);
    if (t && t.creado >= esperandoLigado.desde) {
      const c = $('#ligar-cuerpo');
      if (c) c.innerHTML = `<p style="font:800 24px var(--titulo)">Teléfono ligado</p><p>${esc(A.persona(esperandoLigado.id).nombre)} ya puede marcar su entrada y su salida en la puerta.</p>`;
      esperandoLigado = null;
    }
  }

  // ---------- Sincronización con el servidor del gimnasio ----------
  // Sin servidor (doble clic en index.html) todo queda en este navegador, como antes.
  const sync = { activo: false, version: 0, base: null, direccion: '' };
  const clonar = x => JSON.parse(JSON.stringify(x));
  let empujando = false, otraVez = false, temporizador = null;
  A.alGuardar = () => { if (!sync.activo) return; clearTimeout(temporizador); temporizador = setTimeout(empujar, 120); };

  async function empujar() {
    if (!sync.activo) return;
    if (empujando) { otraVez = true; return; }
    empujando = true;
    let fusiono = false;
    try {
      for (let i = 0; i < 4; i++) {
        const datos = Object.assign({}, clonar(A.estado), { turno: null });
        const r = await fetch('/api/estado', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: sync.version, datos }) });
        if (r.ok) { sync.version = (await r.json()).version; sync.base = datos; break; }
        if (r.status !== 409) break;
        const j = await r.json(); // otro equipo cambió algo: se juntan los dos
        const turno = A.estado.turno;
        const junto = A.fusionar(sync.base, A.estado, j.datos); junto.turno = turno;
        A.usar(junto); sync.base = j.datos; sync.version = j.version; fusiono = true;
      }
    } catch (_) { setTimeout(empujar, 3000); }
    empujando = false;
    if (fusiono) refrescarSuave();
    if (otraVez) { otraVez = false; empujar(); }
  }

  async function traer() {
    if (!sync.activo || empujando) return;
    try {
      const v = await (await fetch('/api/version', { cache: 'no-store' })).json();
      if (v.version === sync.version) return;
      const j = await (await fetch('/api/estado', { cache: 'no-store' })).json();
      if (empujando || !j.datos) return;
      const turno = A.estado.turno;
      const junto = A.fusionar(sync.base, A.estado, j.datos); junto.turno = turno;
      const habiaLocal = JSON.stringify(Object.assign({}, junto, { turno: null })) !== JSON.stringify(Object.assign({}, j.datos, { turno: null }));
      A.usar(junto); sync.base = j.datos; sync.version = j.version;
      if (habiaLocal) empujar();
      refrescarSuave();
    } catch (_) { /* sin conexión por ahora */ }
  }

  // Refresca lo que cambió en otro equipo sin interrumpir lo que se está escribiendo.
  function refrescarSuave() {
    revisarLigado();
    if (!A.estado.turno || ventanaAbierta()) return;
    const activo = document.activeElement;
    const escribiendo = activo && activo.matches('input,select,textarea') && activo.id !== 'q';
    if (vista.ruta === 'recepcion') { refrescarDentro(); if (!vista.fichaId && !vista.q.trim()) refrescarZona(); }
    else if (!escribiendo) render();
  }

  async function arrancar() {
    A.cargar();
    if (location.protocol.startsWith('http')) {
      try {
        const r = await fetch('/api/estado', { cache: 'no-store' });
        if (!r.ok) throw new Error('sin servidor');
        const j = await r.json();
        sync.activo = true;
        sync.direccion = (await (await fetch('/api/red')).json()).direccion;
        if (j.datos) {
          const turno = A.estado.turno && A.usuario(A.estado.turno.usuarioId) ? A.estado.turno : null;
          j.datos.turno = turno; A.usar(j.datos); sync.base = Object.assign(clonar(j.datos), { turno: null }); sync.version = j.version;
        } else {
          sync.version = j.version; sync.base = null; await empujar();
        }
        setInterval(traer, 2000);
      } catch (_) { sync.activo = false; }
    }
    const olvidadas = A.cerrarOlvidadas();
    vista.ruta = location.hash.slice(1) || inicio();
    render();
    const aviso = A.avisoCarga; if (aviso) avisar(esc(aviso));
    if (olvidadas) avisar(`${olvidadas === 1 ? 'Una visita seguía abierta' : `${olvidadas} visitas seguían abiertas`} después de la hora de cierre: ${olvidadas === 1 ? 'quedó' : 'quedaron'} «sin salida».`);
  }

  // ---------- Acciones ----------
  const acciones = {
    'cerrar-ventana': () => cerrarVentana(),
    'aj-tab': d => elegirPestanaAjustes(d.tab),
    'soporte-whatsapp': () => enviarSoporte('whatsapp'),
    'soporte-correo': () => enviarSoporte('correo'),
    'soporte-copiar': () => copiarTexto(textoDatosSistema(), 'Datos del sistema copiados.'),
    'aj-paso': d => { const i = document.getElementById(d.para); if (!i) return; const v = (Number(i.value) || 0) + Number(d.d); i.value = Math.min(Number(i.max) || 999, Math.max(Number(i.min) || 0, v)); },
    'mi-cuenta': () => { abrirMenu(false); ventanaMiCuenta(); },
    'menu-cuenta': (d, b) => alternarMenuCuenta(b),
    'leyenda-iconos': (d, b) => alternarLeyenda(b),
    'cerrar-leyenda': () => cerrarLeyenda(true),
    'mc-editar': () => { cerrarMenuCuenta(); abrirMenu(false); ventanaMiCuenta(); },
    'mc-salir': () => { cerrarMenuCuenta(); acciones['cerrar-sesion'](); },
    'abrir-cerrar-local': () => { abrirMenu(false); ventanaAbrirCerrar(); },
    'tp-ir': d => irGrupoPlanes(d.grupo),
    'tp-pagina': d => irPaginaPlanes(Number(d.n)),
    'planes-mod': d => { if (d.mod !== modPlanes()) cambiarModPlanes(d.mod); },
    'editar-plan': d => conDueno('Editar los planes', () => ventanaEditarPlan(d.id)),
    'editar-pase-beneficios': d => conDueno('Editar los planes', () => ventanaPaseBeneficios()),
    menu: () => abrirMenu(!vista.menuAbierto),
    'cerrar-menu': () => abrirMenu(false),
    'ver-qr': d => ventanaQR(d.id),
    ligar: d => ventanaLigar(d.id),
    desligar: d => { A.desligarTelefono(d.id); render(); avisar('Teléfono desligado. Ya no puede marcar con él.'); },
    'encender-camara': () => encenderCamara(),
    'apagar-camara': () => { apagarCamara(); render(); },
    'simular-abrir': () => ventanaSimular(),
    'simular-qr': d => { cerrarVentana(); mostrarEscaneo(procesarCodigo(d.qr, 'prueba')); },
    'qr-listo': () => cerrarResultadoQR(),
    'qr-deshacer': () => qrDeshacer(),
    'qr-no-es': () => { const r = vista.resultadoQR; A.deshacerEntrada(r.estadia.id, r.cerroVieja && r.cerroVieja.id); A.rechazar(r.p.id, 'No es la persona de la foto', 'Usó el QR de otra persona'); cerrarResultadoQR(`Anotado: no era ${esc(r.p.nombre)}. La entrada se deshizo.`); },
    'qr-va-saliendo': () => { const r = vista.resultadoQR; A.deshacerEntrada(r.estadia.id, r.cerroVieja && r.cerroVieja.id); const s = A.registrarSalida(r.p.id); mostrarEscaneo(s.tipo === 'sin-entrada' ? { tipo: 'sin-entrada', p: r.p, via: r.via } : { tipo: 'salida', p: r.p, estadia: s.estadia, via: r.via }); },
    'qr-esta-entrando': () => {
      const r = vista.resultadoQR; A.deshacerSalida(r.estadia.id); A.cerrarSinSalida(r.estadia.id);
      const ev = A.evaluarEntrada(r.p.id);
      if (ev.tipo !== 'ok') { mostrarEscaneo({ tipo: 'bloqueado', p: r.p, decision: ev, via: r.via }); return; }
      const e = A.registrarEntrada(r.p.id, {}); mostrarEscaneo({ tipo: 'entrada', p: r.p, estadia: e.estadia, cerroVieja: null, via: r.via });
    },
    'seccion-bloqueada': d => avisar(`La sección ${esc(d.t)} está bloqueada por ahora.`),
    'cerrar-sesion': () => { A.salirTurno(); vista.fichaId = null; vista.decision = null; vista.q = ''; vista.rutaPintada = null; render(); },
    abrir: d => abrirFicha(d.id),
    'cerrar-ficha': () => limpiarRecepcion(),
    listo: () => limpiarRecepcion(),
    entrada: d => pedirEntrada(d.id),
    salida: d => pedirSalida(d.id),
    'no-es': d => ventanaRechazo(d.id, 'No es la persona de la foto'),
    'no-entra': d => ventanaRechazo(d.id, MOTIVO_BLOQUEO[(vista.decision || {}).tipo] || 'Otro motivo'),
    renovar: d => ventanaPago(d.id, { darEntrada: true }),
    'pase-de': d => ventanaPago(d.id, { darEntrada: true, soloPase: true }),
    // Socio Diurno fuera de su horario: con un pase Full entra hoy.
    'pase-full': d => ventanaPago(d.id, { darEntrada: true, soloPase: true, modalidad: 'full' }),
    'descongelar-entrar': d => { const p = A.persona(d.id); A.terminarCongelamiento(d.id); avisar(`Congelamiento terminado · ${esc(p.nombre)}. Su plan vence el ${U.fechaCorta(p.vigenteHasta)}.`); pedirEntrada(d.id); },
    congelar: d => ventanaCongelar(d.id),
    'terminar-congelamiento': d => { const p = A.persona(d.id); A.terminarCongelamiento(d.id); render(); avisar(`Congelamiento terminado · ${esc(p.nombre)}. Su plan vence el ${U.fechaCorta(p.vigenteHasta)}.`); },
    'control-medico': d => { try { A.registrarControl(d.id); render(); avisar('Control médico anotado.'); } catch (e) { avisar(esc(e.message)); } },
    'cobrar-cuota': d => ventanaCuota(d.id),
    pagar: d => ventanaPago(d.id, {}),
    'clave-dueno': d => {
      const motivo = MOTIVO_BLOQUEO[(vista.decision || {}).tipo] || 'Fuera de regla';
      ventanaClaveDueno(motivo, dueno => hacerEntrada(d.id, { permiso: motivo, autorizo: dueno.id }));
    },
    espera: () => { const p = A.persona(vista.decision.personaId); vista.pendienteQR = null; limpiarRecepcion(); avisar(`${esc(p.nombre.split(' ')[0])} espera. Cuando alguien salga, presiona «Entrada» de nuevo.`); },
    inscribir: (d) => ventanaPersona({ modo: 'socio', prellenado: d.conBusqueda ? prellenar() : {} }),
    pase: (d) => ventanaPersona({ modo: 'pase', prellenado: d.conBusqueda ? prellenar() : {} }),
    editar: d => ventanaPersona({ modo: 'editar', id: d.id }),
    'ver-socio': d => { vista.socioId = d.id; vista.sociosFiltro = 'todos'; vista.sociosQ = ''; vista.fichaId = null; vista.decision = null; location.hash = '#socios'; },
    'filtro-socios': d => { vista.sociosFiltro = d.f; render(); },
    'pestana-socio': d => {
      vista.socioPestana = d.p;
      const a = $('#detalle-socio'), p = vista.socioId && A.persona(vista.socioId);
      if (a && p) { a.innerHTML = detalleSocio(p); const t = $(`#pestana-${d.p}`); if (t) t.focus(); }
    },
    'anular-pago': d => ventanaAnularPago(d.id),
    comprobante: d => ventanaComprobante(d.id),
    'registrar-pago': () => ventanaElegirPersona(),
    'ep-elegir': d => { cerrarVentana(); ventanaPago(d.id, {}); },
    'ep-nuevo': d => { const t = ($('#ep-q') || {}).value || ''; cerrarVentana(); ventanaPersona({ modo: d.m, prellenado: /^[0-9.\-kK\s]+$/.test(t.trim()) ? { rut: t.trim() } : { nombre: t.trim() } }); },
    'periodo-pagos': d => { vista.pagosPeriodo = d.f; render(); },
    'pago-ver': d => { elegirFila(d.k); ventanaComprobante(d.k); },
    'excel-pagos': () => descargarPagos(),
    'cerrar-caja': () => cerrarCaja(),
    'caja-recontar': () => { vista.cajaRecontar = true; render(); const i = $('#caja-contado'); if (i) i.focus(); },
    'caja-no-recontar': () => { vista.cajaRecontar = false; render(); },
    'avisar-cobro': d => avisarCobro(d.id, d.pago),
    'restaurar-socio': d => ventanaRestaurar(d.id),
    'sel-fila': d => {
      elegirFila(d.k);
      if (vista.ruta === 'pagos') { ventanaComprobante(d.k); return; }
      // En tablet y celular la ficha queda arriba de la tabla: se baja hasta ella.
      if (vista.ruta === 'socios' && window.innerWidth <= 1100) { const a = $('#detalle-socio'); if (a) a.scrollIntoView({ block: 'start' }); }
    },
    'reg-corregir': () => corregirElegida(),
    'reg-anular': () => anularElegida(),
    'reg-ficha': () => fichaElegida(),
    'revisar-todos': () => { vista.revisarTodos = !vista.revisarTodos; render(); },
    'filtro-registro': d => { vista.registroFiltro = d.f; render(); },
    'filtros-abrir': () => { vista.filtrosAbiertos = !vista.filtrosAbiertos; render(); const f = vista.filtrosAbiertos ? $('.filtro-panel input') : $('.boton-filtro'); if (f) f.focus(); },
    'filtros-cerrar': () => { vista.filtrosAbiertos = false; render(); const b = $('.boton-filtro'); if (b) b.focus(); },
    'filtros-limpiar': () => {
      if (vista.ruta === 'pagos') vista.pagosMas = { medios: [], modalidades: [], planes: [], por: [] };
      else vista.registroMas = { planes: [], estado: [], por: [], desde: '', hasta: '' };
      render(); const f = $('.filtro-panel input'); if (f) f.focus();
    },
    'ver-estadia': d => ventanaEstadia(d.id),
    'cargar-planilla': () => ventanaPlanilla(),
    excel: () => descargarExcel(),
    imprimir: () => window.print(),
    'cerrar-local': () => abrirVentana({
      titulo: 'Marcar todas las salidas',
      cuerpo: `<p>¿Recorriste el gimnasio y no queda nadie? ${A.dentro() === 1 ? 'La persona que sigue con la entrada marcada queda' : `Las ${A.dentro()} personas que siguen con la entrada marcada quedan`} con la salida a esta hora y a tu nombre. En Registro aparece como «Cerrada al cierre», distinto de «Sin salida».</p>`,
      pie: `<button class="boton secundario" data-accion="cerrar-ventana">Cancelar</button><button class="boton" id="ok-cierre">Sí, no queda nadie</button>`,
      alAbrir: v => v.querySelector('#ok-cierre').addEventListener('click', () => { const n = A.cerrarLocal(); cerrarVentana(); render(); avisar(`Listo · ${n} ${n === 1 ? 'salida marcada' : 'salidas marcadas'} al cierre`); }),
    }),
    'guardar-ajustes': () => conDueno('Cambiar los ajustes', () => {
      const a = A.estado.ajustes;
      const n = (sel, min) => Math.max(min, Number($(sel).value) || 0);
      // Horarios: los dos vacíos = ese día no abre; si falta uno o abre después de cerrar, no se guarda nada.
      const horarios = {};
      for (const m of a.modalidades) {
        horarios[m.id] = {};
        for (const k of ['semana', 'sabado', 'domingo']) {
          const ab = $(`#h-${m.id}-${k}-a`).value, ci = $(`#h-${m.id}-${k}-c`).value;
          if (!ab && !ci) { horarios[m.id][k] = null; continue; }
          if (!ab || !ci || ab >= ci) { avisar(`Revisa el horario ${esc(m.nombre)} del ${{ semana: 'lunes a viernes', sabado: 'sábado', domingo: 'domingo' }[k]}: la hora de apertura debe ser anterior a la de cierre.`); elegirPestanaAjustes('horarios'); $(`#h-${m.id}-${k}-a`).focus(); return; }
          horarios[m.id][k] = [ab, ci];
        }
      }
      a.aforo = n('#a-aforo', 1); a.horasAviso = n('#a-horas', 1);
      a.modalidades.forEach(m => { m.horario = horarios[m.id]; });
      A.guardar(); render(); avisar('Ajustes guardados.');
    }),
    'descargar-respaldo': () => {
      const blob = new Blob([JSON.stringify(A.estado, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `respaldo-acceso-${hoy()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  };

  function prellenar() {
    const q = vista.q.trim();
    return /^[0-9.\-kK\s]+$/.test(q) ? { rut: q } : { nombre: q };
  }

  // ---------- Eventos globales ----------
  document.addEventListener('click', e => {
    if ($('#menu-cuenta') && !e.target.closest('#menu-cuenta') && !e.target.closest('.persona-turno')) cerrarMenuCuenta();
    if ($('#leyenda-iconos') && !e.target.closest('#leyenda-iconos') && !e.target.closest('[data-accion=leyenda-iconos]')) cerrarLeyenda();
    if (vista.filtrosAbiertos && !e.target.closest('.filtro-caja')) {
      vista.filtrosAbiertos = false;
      const p = $('.filtro-panel'); if (p) p.remove();
      const b = $('.boton-filtro'); if (b) b.setAttribute('aria-expanded', 'false');
    }
    if (e.target.matches('[data-fondo]')) { cerrarVentana(); return; }
    const b = e.target.closest('[data-accion]');
    if (!b || b.disabled) return;
    const f = acciones[b.dataset.accion];
    if (f) { e.preventDefault(); f(b.dataset, b, e); }
  });
  // Doble clic en una fila: en Registro la corrige, en Socios edita sus datos (un clic solo la elige).
  document.addEventListener('dblclick', e => {
    const tr = e.target.closest('.sistema tbody tr');
    if (!tr || e.target.closest('button')) return;
    elegirFila(tr.dataset.k);
    if (vista.ruta === 'pagos') { ventanaComprobante(tr.dataset.k); return; }
    if (vista.ruta === 'socios') { if (A.persona(tr.dataset.k).eliminado) avisar('Este socio fue eliminado: solo se puede consultar su historial.'); else ventanaPersona({ modo: 'editar', id: tr.dataset.k }); } else corregirElegida();
  });
  document.addEventListener('keydown', e => {
    if (ventanaAbierta()) { if (e.key === 'Escape') cerrarVentana(); return; }
    if (e.key === 'Escape' && vista.filtrosAbiertos) { vista.filtrosAbiertos = false; render(); const b = $('.boton-filtro'); if (b) b.focus(); return; }
    if (!A.estado.turno) return;
    if (e.key === 'Escape' && vista.menuAbierto) { abrirMenu(false); return; }
    const enCampo = e.target.matches('input,select,textarea') && e.target.id !== 'q';
    if (e.key === 'F2' && abierta('recepcion')) { e.preventDefault(); if (vista.ruta !== 'recepcion') { location.hash = '#recepcion'; } else { const q = $('#q'); q.focus(); q.select(); } }
    if (e.key === 'F9' && vista.fichaId && vista.ruta === 'recepcion') { e.preventDefault(); pedirEntrada(vista.fichaId); }
    if (e.key === 'F10' && vista.fichaId && vista.ruta === 'recepcion') { e.preventDefault(); pedirSalida(vista.fichaId); }
    if (e.key === 'Escape' && vista.ruta === 'recepcion' && !enCampo) { e.preventDefault(); limpiarRecepcion(); }
    if (vista.ruta === 'registro' && !enCampo && $('.sistema')) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); moverFila(e.key === 'ArrowDown' ? 1 : -1); return; }
      if (e.key === 'Enter' && !e.target.matches('button, a')) { e.preventDefault(); corregirElegida(); return; }
      if (e.key === 'Delete') { e.preventDefault(); anularElegida(); return; }
      if (e.key === 'F3') { e.preventDefault(); fichaElegida(); return; }
    }
    if (e.key === 'Enter' && (e.target.id === 'caja-contado' || e.target.id === 'caja-motivo')) { e.preventDefault(); cerrarCaja(); return; }
    if (vista.ruta === 'pagos' && !enCampo && $('.tabla-pagos')) {
      const x = pagoElegido();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); moverFila(e.key === 'ArrowDown' ? 1 : -1); return; }
      if (e.key === 'Enter' && x && !e.target.matches('button, a')) { e.preventDefault(); ventanaComprobante(x.id); return; }
      if (e.key === 'Delete' && x) { e.preventDefault(); if (x.anulado) avisar('Este pago ya está anulado.'); else ventanaAnularPago(x.id); return; }
      if (e.key === 'F3' && x && abierta('socios')) { e.preventDefault(); const p = A.persona(x.personaId); if (p && p.plan && !p.eliminado) acciones['ver-socio']({ id: p.id }); else if (p && !p.eliminado) abrirFicha(p.id); else avisar('Este socio fue eliminado.'); return; }
    }
    if (vista.ruta === 'socios' && !enCampo && $('.sistema')) {
      const id = vista.socioId;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); moverFila(e.key === 'ArrowDown' ? 1 : -1); return; }
      if (['Enter', 'F3', 'F4'].includes(e.key) && id && A.persona(id).eliminado && !e.target.matches('button, a')) { e.preventDefault(); avisar('Este socio fue eliminado: solo se puede consultar su historial.'); return; }
      if (e.key === 'Enter' && id && !e.target.matches('button, a')) { e.preventDefault(); ventanaPersona({ modo: 'editar', id }); return; }
      if (e.key === 'F4' && id) { e.preventDefault(); ventanaPago(id, {}); return; }
      if (e.key === 'F3' && id) { e.preventDefault(); abrirFicha(id); return; }
    }
    if (e.key === 'Enter' && e.target.matches('tr[data-accion]')) e.target.click();
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'q-socios') { vista.sociosQ = e.target.value; const pos = e.target.selectionStart; render(); const i = $('#q-socios'); i.focus(); i.setSelectionRange(pos, pos); }
    if (e.target.id === 'q-reg') { vista.registroQ = e.target.value; const pos = e.target.selectionStart; render(); const i = $('#q-reg'); i.focus(); i.setSelectionRange(pos, pos); }
    if (e.target.id === 'q-pagos') { vista.pagosQ = e.target.value; const pos = e.target.selectionStart; render(); const i = $('#q-pagos'); i.focus(); i.setSelectionRange(pos, pos); }
    if (e.target.id === 'caja-contado') actualizarDiferencia();
  });
  document.addEventListener('change', e => {
    if (e.target.matches('[data-filtro]')) {
      const lista = (vista.ruta === 'pagos' ? vista.pagosMas : vista.registroMas)[e.target.dataset.filtro], v = e.target.value, id = e.target.id;
      const i = lista.indexOf(v); if (e.target.checked && i < 0) lista.push(v); if (!e.target.checked && i >= 0) lista.splice(i, 1);
      render(); const f = document.getElementById(id); if (f) f.focus(); return;
    }
    if (e.target.matches('[data-filtro-hora]')) {
      vista.registroMas[e.target.dataset.filtroHora] = e.target.value; const id = e.target.id;
      render(); const f = document.getElementById(id); if (f) f.focus(); return;
    }
    if (e.target.id === 'fecha-reg' && e.target.value) { vista.registroFecha = e.target.value; render(); }
    if ((e.target.id === 'pg-desde' || e.target.id === 'pg-hasta') && e.target.value) {
      vista[e.target.id === 'pg-desde' ? 'pagosDesde' : 'pagosHasta'] = e.target.value; const id = e.target.id;
      render(); const f = document.getElementById(id); if (f) f.focus();
    }
    if (e.target.id === 'cargar-respaldo') {
      const archivo = e.target.files[0]; if (!archivo) return;
      conDueno('Reemplazar los datos con un respaldo', () => archivo.text().then(t => {
        try { A.reemplazar(JSON.parse(t)); render(); avisar('Respaldo cargado.'); } catch (err) { avisar(esc(err.message || 'No se pudo leer el respaldo.')); }
      }));
    }
  });
  window.addEventListener('hashchange', () => {
    const r = location.hash.slice(1) || inicio();
    vista.menuAbierto = false;
    if (r !== vista.ruta) { vista.ruta = r; if (r !== 'recepcion') { vista.decision = null; } render(); window.scrollTo(0, 0); const m = $('#principal'); if (m && r !== 'recepcion') m.focus(); }
  });
  // Otra pestaña cambió los datos (por ejemplo, el mismo sistema abierto dos veces).
  window.addEventListener('storage', e => { if (!sync.activo && e.key === 'acceso-mvp-v1') { A.cargar(); if (!ventanaAbierta()) render(); } });
  // Reloj, tiempos de quienes están dentro y aviso de las 3 horas.
  setInterval(() => {
    const olvidadas = A.cerrarOlvidadas();
    if (!A.estado.turno || ventanaAbierta()) return;
    if (olvidadas && vista.ruta !== 'recepcion') render();
    const r = $('#reloj'); if (r) r.textContent = ahoraHHMM();
    if (vista.ruta === 'recepcion') refrescarDentro(); else refrescarFranja();
    const est = $('#estado-local'); if (est) est.outerHTML = estadoLocalHtml();
  }, 30000);
  // Pantalla de bloqueo: la hora y las personas dentro al día, aunque nadie haya tomado el turno.
  setInterval(() => {
    if (A.estado.turno) return;
    const r = $('#reloj-entrar'); if (r) r.textContent = ahoraHHMM();
    const n = $('[data-dentro]'); if (n) n.textContent = `${A.dentro()} de ${A.estado.ajustes.aforo}`;
  }, 10000);

  // ---------- Arranque ----------
  arrancar();
})();
