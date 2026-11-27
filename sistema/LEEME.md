# Control de Gimnasio Advance · maqueta

Maqueta para mostrar cómo entra, está y sale cada persona de un gimnasio. Sigue los 27 pasos del doc
«Control de acceso del gimnasio · auditoría y casos de uso». Se llama «Control de Gimnasio Advance» y usa el logo del
gimnasio, **Advance Salud · Santa Juana** (paquete «Entrega Cliente», 25-11-2026): el isotipo de las tres figuras en el
menú, el inicio de sesión, la barra del celular y la pestaña del navegador; el logo en blanco y negro en el comprobante
de pago y la credencial QR. La puerta y el teléfono usan el isotipo con «Advance Salud» escrito al lado.
Todo claro: un menú lateral angosto gris claro (el logo en un cuadro con el estado del local, que también es el botón
para abrir o cerrar el gimnasio; cada sección con el ícono sobre el nombre; abajo, quién está usando el sistema, que despliega
«Editar cuenta» y «Cerrar sesión») y, arriba, una franja del mismo gris con la hora, el aforo y el
horizonte de máquinas. Colores de Advance Salud (los del logo y la hoja de planes): azul marino #044b7e para botones,
selección y enlaces; celeste #6db9e6 para detalles (máquinas, fondos suaves, encabezados de tabla); verde lima #9fd412
para acentos (barra del aforo, punto de «Abierto», la barrita antes del título de cada tarjeta). Rojo para lo que pide
atención y verde para «Dentro». El inicio de sesión usa el mismo gris, con la marca «Advance Salud · Santa Juana ·
Gimnasio» como en la hoja de planes. La puerta y el teléfono también son claros, como el sistema (opción A, 25-11).
Letras: Manrope para textos y títulos, y los números (horas, fechas, RUT, montos) en letra de máquina
(Consolas), igual que la tabla de Registro. Lo que se imprime (Registro, credenciales) sale en blanco y negro.

## Cómo abrirla

- **Con servidor (recomendado):** en una terminal, dentro de esta carpeta, `node servir.cjs` y abrir
  http://127.0.0.1:3040. Así recepción, la pantalla de la puerta y los teléfonos ven los mismos datos,
  guardados en `datos/estado.json`. La terminal muestra la dirección para los teléfonos del mismo wifi.
- **Sin servidor:** doble clic en `index.html`. Todo queda en ese navegador y no se puede marcar con teléfono.

No necesita instalar nada. Si el Mac pregunta si `node` puede recibir conexiones, hay que permitirlo para que
los teléfonos lleguen. Las letras se cargan de Google Fonts si hay internet; sin internet usa la Manrope
que viene en `letras/`.

## Usuario de prueba

Se entra con usuario y contraseña. Hay un solo usuario, superusuario: tiene el rol de dueño, así que también
autoriza lo fuera de regla (la «clave del administrador» es su misma contraseña).

- **Mi cuenta:** tocando su nombre abajo en el menú (o «Mi cuenta» en Ajustes › Equipo) cada usuario sube su foto
  (queda cuadrada de 240 px y sale en el menú y en Equipo), cambia su nombre, su usuario para entrar (sin tildes ni
  espacios, no se repite), teléfono y correo, y con «Solicitar nueva contraseña» pone una nueva: pide la actual, la
  nueva (4 números) y repetirla. La del dueño es también su clave para autorizar. Queda anotado en los eventos.
- **Menú de la cuenta** (26-11): tocar el usuario abajo en el menú lateral despliega, a su derecha, quién es y dos
  opciones: «Editar cuenta» (abre Mi cuenta) y «Cerrar sesión» (antes «Cambiar turno»; vuelve al inicio de sesión y
  anota «cerró sesión»). Se cierra al elegir, con Esc, tocando fuera o tocando de nuevo el usuario; las flechas recorren
  las opciones.

| Usuario | Contraseña | Rol |
| --- | --- | --- |
| demo | 1234 | Superusuario |

- Las vistas de entrada que se probaron y se descartaron están en `Documentos/Control de acceso - logins descartados`.

## Planes de Advance Salud · Santa Juana

Hoja «Planes y precios» del 25-11-2026 (uso libre, sin límite de días; valores con IVA incluido). Se ven a detalle y se
cambian en la página **Planes** del menú; los horarios se cambian en Ajustes.

- **Dos modalidades, cada una con su horario:** Full (lun a vie 07:00 a 23:30, sáb 08:00 a 20:00) y Diurno (lun a sáb
  10:00 a 20:00). Domingo cerrado. El horario Full es el del local (estado «Abierto», franja de arriba, Cierre del día).
- **Precios Full / Diurno:** pase diario $3.500 / $3.000 · mensual $27.000 / $22.000 · trimestral $72.000 / $57.000 ·
  semestral $138.000 / $108.000 · anual $252.000 / $192.000.
- **Especiales (con requisito que recepción marca como revisado):** Escolar (solo Diurno, $16.000; certificado de alumno
  regular y autorización del apoderado), Universitario / técnico ($22.000 / $18.000; credencial o certificado vigente),
  Universitario semestral (solo Full, $114.000 por 6 meses) y Advance 60+ ($20.000 / $16.000; cédula y examen médico
  de ingreso obligatorio).
- **Fuera de horario no entra:** un socio Diurno que llega fuera de 10:00 a 20:00 puede entrar ese día pagando el pase Full
  (si el local está abierto) o con la clave del administrador. Lo mismo vale para el teléfono en la puerta, que dice su horario.
- **Beneficios (no se acumulan):** preinscripción (20% del primer mes y examen gratis, solo en el primer plan), Plan Dúo /
  familiar (10% para la segunda persona) u otro monto con su motivo. Los planes especiales y el pase no llevan beneficio.
- **Examen médico de ingreso:** se ofrece en el primer plan: gratis desde el trimestral y con preinscripción; mensual $10.000.
- **Anual:** en 1, 2 o 3 cuotas (la primera al inscribir; las otras vencen cada mes y salen en «Por cobrar» desde 5 días
  antes); un congelamiento de hasta 30 días (corre el vencimiento; si vuelve antes se devuelven los días que no usó; al
  renovar, los días congelados se mantienen; mientras dura, en Socios y en la ficha sale «Congelado hasta el …»);
  2 controles médicos. **Semestral:** 1 control médico al 3er mes. Todo eso se ve y se anota en la ficha del socio.
- El comprobante dice la modalidad y su horario, el examen, las cuotas que quedan, el requisito revisado, la dirección
  (Villagrán 199, Santa Juana) y «valores con IVA incluido».

## Qué mostrar

- **Recepción:** buscar por nombre o RUT (F2), Enter abre la ficha, F9 Entrada, F10 Salida, Esc vuelve.
  «Movimientos de hoy» es una tabla: hora, persona, movimiento, detalle (plan, cuánto estuvo, motivo) y quién registró.
  - Constanza Jara: plan vencido hace pocos días: vencido es vencido (no hay días de gracia), renovar o clave del administrador.
  - Felipe Rivera: vencido hace 15 días: renovar, clave del administrador o no entra.
  - Ignacio Bustos: sin plan, viene con pase diario: cobrar el pase de hoy o inscribirlo con un plan.
  - Un socio Diurno que llega después de las 20:00: fuera de su horario. (Los socios que ya estaban quedaron en Full;
    para mostrarlo, cobra a alguien un plan Diurno.)
  - Tomás Herrera: quedó dentro desde ayer: al marcar Entrada, la anterior queda «sin salida».
  - Cualquiera que esté dentro: Entrada avisa «ya entró», no duplica.
- **QR en Recepción** (ya no hay página aparte): cada socio tiene su QR (en su ficha y en Socios: ver, imprimir
  credencial o descargar imagen para mandarla por WhatsApp; «Cambiar QR» anula el anterior). El buscador de Recepción
  también lee el QR: el lector USB escribe el código ahí y aprieta Enter. En la misma barra va la cámara.
  - El QR decide solo: si está fuera, entrada; si está dentro hace menos de 3 horas (las del aviso), salida; si lleva
    más, la entrada anterior queda «sin salida» y se marca una nueva. Si se lee de nuevo antes de 5 minutos, no cuenta como
    salida («Ya registrado», con un botón «Va saliendo» en Recepción).
  - Salida a menos de 5 minutos de la entrada (botón, F10, su cara en «Dentro ahora» o Cierre del día): se pide confirmar
    («¿Registrar su salida?»), porque suele ser un doble clic o la persona equivocada.
  - Visitas olvidadas: una hora después del cierre del día en que entró (o 3 horas después de entrar, si entró fuera de
    horario), la visita que sigue abierta se cierra sola como «sin salida», con la hora de cierre. En Registro dice «Se
    cerró sola una hora después del cierre» y, al abrir el sistema, un aviso cuenta cuántas se cerraron.
  - El resultado queda arriba de «Movimientos de hoy»: Deshacer, «No es la persona», «No, va saliendo» y «No, está entrando».
  - Si no puede entrar (vencido, sin plan, aforo), se abre su ficha con las opciones de siempre. Si recepción pasa
    otro QR, aprieta Esc o se va a otra sección sin resolverlo, queda anotado que no entró (con el motivo).
  - Cámara: usa el lector del navegador si lo tiene (Chrome de Mac y Android) y si no, jsQR (Chrome de Windows,
    Firefox, Safari). Solo funciona en el mismo equipo (127.0.0.1) o con https. «Simular QR», en la misma barra,
    abre una ventana para probar la maqueta sin lector ni cámara: cada persona con lo que pasará si pasa su QR
    ahora y el botón «Pasar QR».
- **Marcar con el teléfono del socio:**
  1. En la ficha del socio (o en Socios), «Ligar su teléfono»: aparece un QR que sirve una vez y vence en 10 minutos.
     El socio lo escanea con la cámara de su teléfono (mismo wifi) y aprieta «Sí, ligar». Recepción ve «Teléfono ligado».
  2. En Ajustes, «Abrir pantalla de la puerta»: va en una tablet junto a la entrada. El QR a la izquierda (cambia cada
     30 segundos) y, a la derecha, cómo marcar, el horario de hoy de Full y Diurno y las últimas 6 marcas de hoy (con el
     nombre corto, «Valentina M.»). En tablet vertical, la tabla va debajo a todo el ancho.
  3. El socio escanea el QR de la puerta al llegar y al irse. Su teléfono (claro, en una tarjeta) muestra «Entrada
     registrada» o «Salida registrada» con la hora grande y, debajo, su plan, cuándo vence y su horario de hoy; si no
     puede entrar, el motivo y «pasa por recepción». En la puerta, su nombre aparece arriba a la derecha unos segundos
     (borde lima si entra, celeste si sale, rojo si no puede) sin tapar el QR, y recepción ve «Entrada con su teléfono».
  - Un teléfono por socio: ligar otro deja sin efecto el anterior. «Desligar» en Socios.
  - Una foto del QR de la puerta no sirve desde la casa: vence en menos de un minuto.
- **Dentro ahora:** fotos cuadradas, las más nuevas primero; quien acaba de pasar su QR queda marcado en azul mientras
  se ve su resultado. A las 3 horas el borde y el tiempo se ponen rojos; nada se cierra solo. Tocar una foto marca la salida.
- **Registro · Para revisar:** una sola línea con cuántos pendientes hay (más de 3 h dentro, sin salida, no entraron);
  «Ver» abre la lista compacta con «Corregir».
- **Socios:** pagos y su historial (con su comprobante), anular un pago con motivo. En «Editar datos», «Eliminar socio» pide la clave del
  administrador: el socio deja de aparecer y su QR y su teléfono dejan de servir, pero sus visitas y pagos quedan.
  El filtro «Eliminados» los muestra solo para consultar su historia (sin editar ni cobrar); «Restaurar socio»,
  también con la clave del administrador, lo devuelve (su QR vuelve a servir; el teléfono se liga de nuevo). Inscribir (con foto y permiso de datos) y el pase
  diario se hacen desde Recepción.
  Se ve con la misma tabla que Registro, a todo el ancho: un clic elige la fila y su ficha aparece abajo; ↑↓ mueven la selección,
  Enter o doble clic editan los datos, F4 registra un pago y F3 lleva a la persona a Recepción.
- **Registro:** corregir horas o anular con motivo, cargar lo anotado en papel, descargar Excel, imprimir.
  El botón «Filtros», junto al buscador, filtra además por plan, estado (dentro, salió, sin salida, no entró,
  salida sin entrada, anulada), quién registró y entre qué horas.
- **Pagos** (26-11, opción A; menú, entre Registro y Cierre del día): lo que se cobró y quién tiene que pagar.
  - **Cifras de arriba:** cobrado en el período (con cuántos cobros y anulados), efectivo, tarjeta (débito + crédito),
    transferencia y cuántos socios deben (cuántos con el plan vencido). Siguen al período, a los filtros y a la búsqueda.
  - **Cobros:** Hoy, Semana, Mes o Entre fechas, «Filtros» (medio de pago, modalidad, plan, quién registró) y búsqueda
    por socio, RUT o N° de comprobante. Cada fila: hora, socio, plan, medio (con su color) y monto, con la etiqueta
    «Anulado», «Descuento» u «Otro monto». Un clic en la fila (o en su ícono) abre el comprobante, que ahora trae
    «Anular cobro» (pide el motivo y la clave del administrador; queda quién autorizó). Las flechas eligen fila, Enter abre
    el comprobante, Supr anula y F3 va a la ficha. El N°, quién cobró
    y la nota salen al pasar el mouse. Si la tarjeta queda angosta, el plan y el medio pasan bajo el nombre.
    «Descargar Excel» baja los cobros del período; «Registrar pago» pregunta a quién (o inscribe si es nuevo).
  - **Por cobrar:** agrupado en «Plan vencido», «Vence esta semana» y «Cuotas del plan anual», con la situación en
    palabras («Venció hace 95 días», «La cuota vence en 3 días») y cuándo se avisó. «Avisar» abre WhatsApp con el
    mensaje escrito (recepción lo revisa y lo envía) y queda anotado; «Cobrar» y «Cobrar cuota» cobran ahí mismo.
  - La caja ya no está aquí: se cuadra en Cierre del día. El diseño anterior quedó en vistas descartadas
    («Pagos - cobros, caja y por cobrar juntos»).
- **Ventana de cobro** (la misma en Pagos, Recepción, Socios, Inscribir socio y Pase diario): si el monto no es el
  precio pide el motivo (descuento u otro monto); en efectivo, «Recibí» calcula el vuelto. Al cobrar sale el
  comprobante con número correlativo, para imprimir o mandar por WhatsApp. Es un comprobante interno, no una boleta.
- **Cierre del día** (26-11, opción B, tablero): una franja dice cuántos pasos faltan para cerrar el día («Nadie dentro»
  y «Caja cerrada») y a qué hora cierra el gimnasio; con los dos listos se pone verde («Día cerrado») y ofrece
  «Cerrar sesión». Debajo, tres tarjetas:
  - **Personas dentro:** cuántas hay, cada una con su botón para marcar la salida, y «No queda nadie: marcar las N
    salidas» (pide confirmar; en Registro quedan como «Cerrada al cierre», distinto de «Sin salida»).
  - **Caja:** cuánto debería haber en efectivo, «¿Cuánto contaste?», la diferencia en palabras («Faltan $1.500»,
    «Sobran $500», «Cuadra») y el motivo si no cuadra. «Cerrar caja» lo deja anotado (sale en Registro como «Cierre de
    caja»). Tarjetas y transferencias no se cuentan. Cerrada muestra lo contado, quién y a qué hora, con «Contar de
    nuevo»; si después hubo cobros, pide contar otra vez.
  - **Gimnasio:** abierto hasta qué hora o cerrado (y cuándo abre). «Cerrar el gimnasio ahora» (o «Abrir») pide la
    clave del administrador, igual que el logo del menú.
  Abajo, **Así fue el día**: entradas, personas distintas, pases diarios y cobrado; un gráfico de a qué hora vino la
  gente (la hora con más gente en azul marino) y «Para revisar»: quién no entró, quién pasó fuera de regla (y quién
  autorizó) y quién no marcó la salida, por hora. El diseño anterior quedó en vistas descartadas («Cierre del día -
  pasos 1, 2 y 3»).
  Para bloquear una sección (se ve con candado y no se puede entrar), poner su nombre en la lista `BLOQUEADAS` de `js/app.js`.
  Con alguna bloqueada, al iniciar sesión se llega a la primera sección abierta y una dirección bloqueada lleva ahí con
  un aviso; los enlaces y atajos hacia ella se ocultan (el nombre en Por cobrar, F3 en Pagos, F2, el enlace a Planes
  en Ajustes). El 26-11 estuvieron bloqueadas por un rato Recepción, Socios, Registro y Planes; ahora la lista está vacía
  y todo está activo.
- **Planes** (26-11, tarjetas de precio): arriba se elige la modalidad (Full o Diurno; el indicador se desliza y los
  precios cuentan hasta el valor nuevo) y una franja con su horario, el pase diario y los beneficios. Cada plan es una
  tarjeta: nombre grande, píldora azul noche con el precio, y un panel de color con lo que incluye (✓) y lo que no (✗):
  examen de ingreso, controles, cuotas, congelamiento y beneficios (que todos son de uso libre va en el subtítulo); abajo,
  cuántos socios vigentes lo tienen. Desde el 26-11 las tarjetas van en **una sola fila que se desliza** (carrusel), para
  que nunca haya que bajar. Arriba, al centro, dos opciones separadas como filtros, «Planes generales» y «Planes
  especiales» (con cuántos hay; la elegida en azul marino), que llevan a su grupo; desde el 27-11 ya no hay flechas ni
  «1 de 2». Además, puntos abajo, deslizar con el dedo o el trackpad y las flechas del teclado. La nota «con requisito ·
  sin beneficio» se quitó el 27-11. Al cambiar de grupo, la píldora azul se desliza de una opción a la otra, las tarjetas
  que se ven salen hacia el lado y las del otro grupo entran una tras otra desde el lado contrario, con las marcas
  dibujándose y la cinta que salta, igual que al llegar a la página (sin movimiento si el equipo pide menos movimiento). Sin rebotes: la píldora no se pasa de
  largo, el carrusel no se reacomoda mientras dura el cambio y solo se mueven las tarjetas que están a la vista. Caben 4 por vista en pantalla grande, 3 bajo 1240 px, 2 bajo 900 px y en celular una, con la siguiente asomando. Las tarjetas
  son más compactas y el requisito de los especiales se corta en 2 líneas (completo al pasar el mouse). Al cambiar Full
  o Diurno se queda en la misma página. El diseño en dos filas quedó en vistas descartadas («Planes - tarjetas en dos filas»).
  Todas iguales (panel celeste claro, píldora azul noche, marcas azules); el de mejor precio al mes va destacado (más alto,
  con lo verde: borde, cinta, píldora y marcas). Los especiales llevan su requisito; si un plan no existe en la modalidad elegida, su tarjeta se apaga
  («Solo Full»). Al llegar, las tarjetas suben una tras otra y las marcas se dibujan (nada se mueve si el equipo pide
  menos movimiento). «Editar plan» abre una ventana (nombre, precios —vacío = no existe—, requisito, examen obligatorio,
  controles, cuotas, congelamiento) y «Editar pase y beneficios» otra; las dos piden la clave del administrador si no lo es.
  Las fichas anteriores quedaron en vistas descartadas («Planes - fichas de a cuatro»).
- **Ajustes** (26-11, combinación de las opciones A y C): pestañas arriba (Gimnasio · Horarios · Equipo · Pantalla de la
  puerta · Respaldo) y, en cada una, tarjetas de a dos como la configuración de HiGestio: título, para qué sirve, los campos
  y su «Guardar». Gimnasio: Capacidad (aforo y aviso con botones − y +) y Estado del local (en grande, con el botón para
  abrir o cerrar). Horarios: una tarjeta por modalidad, cada día con su barra de 06:00 a 24:00 que sigue lo que se escribe.
  Equipo: Usuarios y Tu cuenta (Editar cuenta, Cerrar sesión). Pantalla de la puerta y Teléfonos ligados. Descargar y
  Cargar respaldo. Cambiar de pestaña no pierde lo escrito; cualquier «Guardar» guarda el gimnasio y los horarios, y si un
  horario está mal muestra la pestaña Horarios. Las vistas anteriores quedaron en vistas descartadas.
- **Abrir o cerrar el gimnasio:** el logo del menú es un botón. Muestra cómo está (por horario o a mano) y qué pasa si
  se cambia, y siempre pide la clave del administrador (el dueño), aunque quien esté usando el sistema sea el dueño.
  Cerrado a mano no entra nadie, ni en recepción ni con el teléfono, hasta que se abra o hasta la próxima apertura del
  horario; abierto fuera de horario entran los socios Full y los pases Full hasta el cierre de hoy (o medianoche); los
  Diurno siguen con su horario. Si lo pedido es lo que dice el horario, vuelve al horario. Bajo el logo dice «a mano»,
  la puerta dice «Abierto fuera de horario» o «Cerrado por ahora», y queda anotado en los eventos.

## Datos

Con servidor, los datos quedan en `datos/estado.json` (esa carpeta nunca se muestra por la web). Sin servidor, quedan en el navegador donde se abre. Los datos de ejemplo son ficticios y se arman una sola vez,
según la hora en que se abre por primera vez (de madrugada, los movimientos quedan en el día anterior).
Para volver a un estado anterior se carga un respaldo en Ajustes. Una vez al día se guarda una copia; si los datos se dañan,
el sistema arranca desde ella.

## Datos de prueba de un día pesado

`herramientas/generar-dia-pesado.cjs` arma un gimnasio con mucho movimiento usando las mismas reglas del sistema con un reloj
simulado: 73 socios (Full y Diurno, planes especiales, anuales en cuotas, uno congelado, dos eliminados), 14 visitas con
pase diario, 4 meses de pagos, 5 semanas de visitas con cierres de caja, y hoy un día pesado: aforo lleno en la tarde y
gente rechazada por aforo, pases, cobros, cuotas, un permiso del dueño, una entrada deshecha y un pago cobrado dos veces.
Se corre con `node herramientas/generar-dia-pesado.cjs . dia-pesado.json` y se carga en Ajustes → «Cargar respaldo».
Más fácil: `node herramientas/simular-datos.cjs` (o doble clic en «Simular datos de prueba.bat», en la carpeta de arriba)
genera los datos hasta este momento y los carga directo en el servidor andando, conservando los usuarios y los ajustes;
antes guarda un respaldo en Documentos. De madrugada, con el gimnasio cerrado, `--ayer` deja ayer como el día pesado,
completo y cerrado (así se cargó el 27-11-2026 a las 00:20).
Y `node herramientas/simular-hoy.cjs`, de madrugada, agrega movimientos de HOY sobre los datos que hay: el administrador
abre el gimnasio a mano a las 00:00 y desde ahí entran, salen, pagan y avisan hasta ese momento (con respaldo antes).
Así se armó el 27-11-2026 a las 00:27: 23 movimientos y 14 personas dentro.
El 25-11-2026 se cargó uno; los datos de antes quedaron en `Documentos/Control de acceso - respaldos`.

## Archivos

- `js/reglas.js`: todas las reglas de acceso, en un solo lugar.
- `js/semilla.js`: los datos de ejemplo.
- `js/app.js`: las pantallas de recepción.
- `puerta.html`: la pantalla de la puerta. `t.html`: la página que se abre en el teléfono del socio.
- `servir.cjs`: el servidor; guarda los datos y corre las mismas reglas para lo que marcan los teléfonos.
- `css/app.css`: el diseño.
- `img/`: el logo de Advance Salud, recortado de los PNG del paquete del cliente: `isotipo.png` (las tres figuras),
  `logo-horizontal-negro.png` (comprobante y credencial). El logo para fondo oscuro ya no se usa: quedó en `../archivo/`.
- `js/vendor/qr-crear.js`: dibuja los QR (librería qrcode 1.5.4, licencia MIT en `qrcode-LICENCIA.txt`).
- `js/vendor/jsQR.js`: lee los QR con la cámara donde el navegador no trae lector (jsQR 1.4.0, licencia Apache 2.0
  en `jsQR-LICENCIA.txt`). Se carga solo al encender la cámara.

## Cómo está hecho (para quien programe)

- Sin dependencias ni compilación: HTML, CSS y JavaScript del navegador, y Node 18 o más nuevo para `servir.cjs`.
- `js/reglas.js` es la única fuente de las reglas (entrada, salida, vigencia, aforo, pagos, QR, teléfono).
  Corre en el navegador y también en el servidor, dentro de un `vm`, para lo que marcan los teléfonos.
- El servidor guarda todo en `datos/estado.json` (se crea solo; escritura a un archivo aparte y después se reemplaza).
  API: `GET/PUT /api/estado` con número de versión (409 si otro equipo guardó antes), `/api/version`,
  `/api/red`, `/api/puerta` (QR que cambia cada 30 s, firmado con HMAC), `/api/vinculo`, `/api/ligar`,
  `/api/marcar` y `/api/yo`.
- Cada navegador junta sus cambios con los del servidor registro por registro (`fusionar` en reglas.js);
  el turno de recepción queda en cada equipo.
- Pruebas de las reglas: se cargan `reglas.js` y `semilla.js` en un `vm` de Node (no vienen en el zip).
- Pendiente para pasar de maqueta a sistema: usuarios y permisos en el servidor (hoy la API no pide clave),
  https con dominio (cámara en celulares y huella o cara), respaldo fuera del equipo.

## Revisión de prolijidad (26-11-2026)

Textos: un solo nombre para cada cosa (clave del administrador, visita, dígitos, «Registró», fuera de regla), español
neutro (sin «al tiro», «plata», «mesón», «aprieta»; «no posee» en vez de «no tiene»), singular y plural según el número,
Preinscripción sin guion. Pantallas: las tablas de Registro y Pagos caben siempre (Pagos va a todo el ancho hasta 1640 px y
esconde columnas a tiempo), la barra de desplazamiento reserva su lugar (nada salta), montos con «$» delante, sin flechitas
en los campos numéricos, sin palabras sueltas al final de un párrafo, Cierre del día con pasos 1-2-3. Respaldo de antes en
Documentos/Control de acceso - respaldos/gimnasio-acceso-mvp 26-11-2026 antes de la revisión de prolijidad.

- **Avisos** (26-11): duran 3 segundos, miden lo que su texto (hasta 560 px) y quedan centrados abajo en el área de
  trabajo (con el menú a la izquierda, no en toda la pantalla); sin botón «Deshacer», el texto va al centro.
- **Franja de arriba** (26-11): las máquinas, de 100 px de alto, se reparten a lo ancho del espacio entre la hora y los datos
  (nunca pasan por debajo de «Dentro ahora»). Cada una es su propio dibujo: banca, rack, mancuernero, trotadora y poleas y,
  si sobra espacio, bicicleta, pelota con pesas rusas y remo (8 en 1920 px, 7 en 1770, 5 en 1460). Las que no caben se
  ocultan enteras, nunca se cortan. Si el espacio no alcanza ni para las cinco (bajo unos 1400 px), se ve la sala entera
  más chica. El piso es una línea de lado a lado. En el celular sigue la sala doble de 44 px a lo ancho. Las anteriores
  (dos salas en espejo centradas; una sola sala a la izquierda) quedaron en vistas descartadas.

- **Ajustes › Soporte** (26-11): contacto (WhatsApp, correo, horario de atención, con botones para escribir directo),
  «Escribir a soporte» (tipo, urgencia, asunto y qué pasó; arma el mensaje con los datos del sistema y lo abre listo en
  WhatsApp o en el correo), «Antes de escribir» (preguntas frecuentes) y «Datos del sistema» con «Copiar datos».
  **Los datos de contacto son de ejemplo** (constante SOPORTE en js/app.js): reemplazarlos por los reales.

- **Recepción en pantallas grandes** (26-11): «Dentro ahora» crece hacia la izquierda según el ancho (360 px hasta 1500 px,
  460 px desde 1500, 560 px desde 1700 y 670 px desde 2000): 3, 4, 5 o 6 caras por fila. Con 29 personas dentro, en 1770 px
  son 6 filas en vez de 10.

- **Qué significa cada ícono** (26-11): botón «i» a la izquierda de «Inscribir socio» en Recepción. Despliega los íconos de
  Movimientos de hoy (entró, salió, no entró, fuera de regla), los marcos de Dentro ahora (borde rojo, marco azul) y el
  número rojo del menú. Se cierra con la ×, con Esc, tocando fuera o tocando de nuevo el botón.
