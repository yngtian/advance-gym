/* Datos de ejemplo, ficticios. Se arman una sola vez, según la hora en que se abre por primera vez,
   y después quedan guardados: no se renuevan solos. («Volver al ejemplo» se quitó de Ajustes el 25-11-2026.) */
(function () {
  'use strict';

  const NOMBRES = [
    'Valentina Muñoz Soto', 'Matías González Rojas', 'Catalina Díaz Fuentes', 'Benjamín Pérez Silva', 'Josefa Morales Castro',
    'Tomás Herrera Vega', 'Antonia Reyes Lagos', 'Joaquín Torres Pinto', 'Florencia Castillo Mora', 'Vicente Araya Núñez',
    'Isidora Sepúlveda Ríos', 'Agustín Contreras Leiva', 'Martina Espinoza Tapia', 'Lucas Valenzuela Bravo', 'Emilia Gutiérrez Paredes',
    'Maximiliano Romero Salas', 'Sofía Navarro Ortiz', 'Cristóbal Vargas Medina', 'Javiera Campos Figueroa', 'Diego Carrasco Molina',
    'Fernanda Alarcón Riquelme', 'Sebastián Fuentes Cáceres', 'Constanza Jara Olivares', 'Felipe Rivera Sandoval', 'Camila Pizarro Vera',
    'Ignacio Bustos Henríquez', 'Paula Ortega Saavedra', 'Nicolás Vidal Toledo', 'Daniela Garrido Cortés', 'Rodrigo Salinas Peña',
  ];
  const CONTACTOS = ['Patricia Soto', 'Jorge Rojas', 'María Fuentes', 'Luis Silva', 'Carmen Castro', 'Pedro Vega', 'Rosa Lagos', 'Hugo Pinto'];
  const MEDIOS = ['Débito', 'Efectivo', 'Transferencia', 'Crédito'];

  function crear(ahora) {
    const U = () => window.Acceso.util;
    const { fechaISO, sumarDias, sumarMeses, dvRut, formatoRut } = U();
    let semillaAzar = 20261121;
    const azar = () => { semillaAzar = (semillaAzar * 1664525 + 1013904223) % 4294967296; return semillaAzar / 4294967296; };
    const entre = (a, b) => a + Math.floor(azar() * (b - a + 1));
    const id = () => Math.floor(azar() * 1e12).toString(36);
    const telefono = () => `+56 9 ${entre(3000, 9999)} ${entre(1000, 9999)}`;
    const hoy = fechaISO(ahora);
    const enDia = (fecha, h, m) => { const [y, mo, d] = fecha.split('-').map(Number); return new Date(y, mo - 1, d, h, m).toISOString(); };
    const haceMin = min => new Date(ahora.getTime() - min * 60000).toISOString();

    // Planes, precios y horarios de Advance Salud · Santa Juana (los mismos de reglas.js).
    const ajustes = Object.assign({ aforo: 25, horasAviso: 3 }, window.Acceso.ajustesAdvance());
    // Un solo usuario para mostrar el sistema: superusuario (rol de dueño, autoriza lo fuera de regla).
    const usuarios = [
      { id: 'u-demo', nombre: 'Demo', usuario: 'demo', rol: 'dueno', pin: '1234' },
    ];
    // Todo lo del ejemplo queda registrado por demo. Se sigue llamando a azar() para que el resto del ejemplo no cambie.
    const quien = () => { azar(); return 'u-demo'; };

    const personas = [];
    const pagos = [];
    NOMBRES.forEach((nombre, i) => {
      const cuerpo = String(entre(10000000, 24999999));
      const p = {
        id: 'p' + (i + 1), tipo: 'socio', nombre, rut: formatoRut(cuerpo + dvRut(cuerpo)), telefono: telefono(),
        emergencia: { nombre: CONTACTOS[i % CONTACTOS.length], telefono: telefono() }, foto: null, consentimiento: true,
        vigenteHasta: null, ancla: null, mesesPagados: 0, plan: null, creado: enDia(sumarDias(hoy, -entre(40, 200)), 10, 0), creadoPor: 'u-demo',
        qr: String(entre(1, 9)) + String(entre(10000, 99999)) + String(entre(100000, 999999)),
      };
      let ancla = null;
      let planId = i % 7 === 3 ? 'trimestral' : i % 11 === 5 ? 'anual' : 'mensual';
      // Algunos en Diurno (ninguno de los que están dentro esta noche) y algunos en semestral o en planes especiales.
      // Se decide sin llamar a azar(), para que los QR y el resto del ejemplo no cambien.
      let mod = [11, 13, 15, 17, 19, 21].includes(i) ? 'diurno' : 'full';
      let otro = planId === 'mensual' && i % 9 === 2 ? 'semestral' : null;
      if (i === 12) { otro = 'escolar'; mod = 'diurno'; }
      if (i === 14) otro = 'universitario';
      if (i === 18) otro = 'advance-60';
      if (i <= 21) ancla = sumarDias(hoy, -entre(0, 26));
      if (i === 22) { ancla = sumarMeses(sumarDias(hoy, -1), -1); planId = 'mensual'; } // venció hace 2 días
      if (i === 23) { ancla = sumarMeses(sumarDias(hoy, -14), -1); planId = 'mensual'; } // venció hace 15 días
      if (i === 24) { ancla = sumarMeses(sumarDias(hoy, -39), -1); planId = 'mensual'; } // venció hace 40 días
      if (i >= 27) { ancla = sumarMeses(sumarDias(hoy, 3), -1); planId = 'mensual'; } // vence en 2 días
      if (ancla) {
        const largo = planId !== 'mensual';
        if (otro && i <= 21) planId = otro;
        const meses = ajustes.planes.find(x => x.id === planId).meses;
        if (largo && i <= 21) ancla = sumarDias(hoy, -entre(20, 60));
        else if (planId === 'semestral') ancla = sumarDias(hoy, -(30 + i));
        p.ancla = ancla; p.mesesPagados = meses; p.plan = planId; p.modalidad = mod;
        p.vigenteHasta = sumarDias(sumarMeses(ancla, meses), -1);
        pagos.push({
          id: id(), personaId: p.id, cuando: enDia(ancla, entre(8, 20), entre(0, 59)), plan: planId, modalidad: mod,
          precio: ajustes.planes.find(x => x.id === planId).precios[mod], total: ajustes.planes.find(x => x.id === planId).precios[mod],
          monto: ajustes.planes.find(x => x.id === planId).precios[mod], medio: MEDIOS[i % MEDIOS.length],
          requisito: ajustes.planes.find(x => x.id === planId).requisito || null,
          desde: ancla, hasta: p.vigenteHasta, usuarioId: quien(), anulado: false,
        });
        // Advance 60+ exige el examen médico de ingreso: va en su primer pago.
        if (planId === 'advance-60') { const x = pagos[pagos.length - 1]; x.examen = { monto: ajustes.beneficios.examen }; x.monto += ajustes.beneficios.examen; p.examenIngreso = { cuando: x.cuando, pagoId: x.id }; }
      }
      if (i === 25) { p.creado = haceMin(60 * 26); } // inscrita ayer, todavía sin pago
      if (i === 26) {
        p.tipo = 'pase';
        p.vigenteHasta = hoy;
        pagos.push({ id: id(), personaId: p.id, cuando: haceMin(31), plan: 'pase', modalidad: 'full', precio: ajustes.paseDiario.full, total: ajustes.paseDiario.full, monto: ajustes.paseDiario.full, medio: 'Efectivo', desde: hoy, hasta: hoy, usuarioId: 'u-demo', anulado: false });
      }
      personas.push(p);
    });

    const estadias = [];
    const estadia = (pi, entrada, salida, fin) => estadias.push({
      id: id(), personaId: 'p' + (pi + 1), entrada, salida, fin, entradaPor: quien(), salidaPor: salida ? quien() : null,
      anulada: false, cargadaDespues: false, como: null, correcciones: [],
    });

    // Semana anterior: historial para el último ingreso, las horas punta y el registro.
    for (let d = 6; d >= 1; d--) {
      const fecha = sumarDias(hoy, -d);
      const usados = new Set();
      const cantidad = entre(12, 18);
      for (let k = 0; k < cantidad; k++) {
        let pi = entre(0, 23);
        while (usados.has(pi)) pi = (pi + 1) % 24;
        usados.add(pi);
        const h = [7, 7, 8, 9, 12, 13, 18, 18, 19, 19, 20, 10, 17, 21][entre(0, 13)];
        const m = entre(0, 59);
        const entrada = enDia(fecha, h, m);
        const salida = new Date(new Date(entrada).getTime() + entre(45, 100) * 60000).toISOString();
        if (d === 1 && pi === 5) continue;
        estadia(pi, entrada, salida, 'normal');
      }
    }
    // Ayer: alguien se fue sin marcar y nadie cerró el local.
    estadia(5, enDia(sumarDias(hoy, -1), 19, 40), null, null);
    // Ayer también quedó una estadía «sin salida».
    estadia(21, enDia(sumarDias(hoy, -1), 7, 15), null, 'sin-salida');

    // Hoy: quienes ya se fueron.
    [[10, 300, 70], [11, 280, 55], [12, 260, 80], [13, 240, 60], [14, 225, 75], [15, 190, 50], [16, 170, 65], [17, 150, 58], [18, 130, 62], [19, 95, 48]]
      .forEach(([pi, hace, dura]) => estadia(pi, haceMin(hace), haceMin(hace - dura), 'normal'));
    // Hoy: quienes siguen dentro. Una lleva más de 3 horas.
    [[0, 12], [1, 25], [2, 38], [3, 47], [4, 55], [6, 70], [7, 85], [8, 110], [26, 30], [9, 200]]
      .forEach(([pi, hace]) => estadia(pi, haceMin(hace), null, null));

    const eventos = [
      { id: id(), tipo: 'rechazo', cuando: haceMin(42), usuarioId: 'u-demo', personaId: 'p25', texto: 'Plan vencido · no quiso renovar hoy' },
    ];

    return { version: 1, creado: ahora.toISOString(), ajustes, usuarios, personas, pagos, estadias, eventos, turno: null };
  }

  window.Semilla = { crear };
})();
