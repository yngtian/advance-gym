# Advance Gym

Todo lo del **Control de Gimnasio Advance** (Advance Salud · Santa Juana) en una sola carpeta, ordenado el 26-11-2026.

| Carpeta | Qué tiene |
|---|---|
| `sistema/` | El sistema: recepción, socios, registro, pagos, planes, cierre del día y ajustes; la pantalla de la puerta (`puerta.html`) y la página del teléfono (`t.html`). Su propio `LEEME.md` explica cada parte. |
| `video-comercial/` | El generador del comercial (50 s, PC y reel, solo con efectos de sonido). *(No se sube a GitHub.)* |
| `Videos/` | Los comerciales terminados. En `Opciones de música/` quedan las versiones con música que no se eligieron. *(No se sube a GitHub: pesa mucho.)* |
| `Vistas/` | Capturas de cada pantalla, de antes del 26-11 (no tienen los nuevos Pagos, Cierre del día ni Planes). *(No se sube a GitHub.)* |
| `Simular datos de prueba.bat` | Reemplaza los datos por un gimnasio de prueba con mucho movimiento hasta ese momento (pide confirmar y guarda un respaldo antes). Úsalo con el gimnasio abierto. |
| `archivo/` | Lo que el sistema ya no usa, guardado por si acaso: el logo para fondo oscuro y los datos de antes de la demo (23-11). *(No se sube a GitHub.)* |

## Abrir el sistema

En una terminal, dentro de `sistema/`:

```
node servir.cjs
```

y abrir http://127.0.0.1:3040. Los datos quedan en `sistema/datos/estado.json`. No necesita instalar nada.
En un computador nuevo parte con los datos de ejemplo de `sistema/js/semilla.js` (usuario `demo`, clave `1234`).

**Qué no está en GitHub** (ver `.gitignore`): los datos del gimnasio (`sistema/datos/estado.json`), la clave del servidor
(`sistema/datos/secreto.txt`, se crea sola al abrirlo), los respaldos, el comercial (generador y videos), las capturas viejas y lo archivado.

## Volver a grabar el comercial

Dentro de `video-comercial/`:

- `node grabar.cjs` graba la versión PC y `node grabar.cjs --formato reel` la vertical; quedan en `Videos/`.
- `node grabar.cjs --cuadros 3,12.5` guarda esos cuadros como imagen, para revisar sin grabar todo.
- `node capturar.mjs` vuelve a sacar las pantallas del sistema. Necesita una **copia de prueba** del sistema andando
  en el puerto 3041 (nunca los datos reales) y Chrome sin ventana en el puerto 9333.

El comercial toma la letra (Manrope) y el isotipo directo de `sistema/`, así no hay copias repetidas.

## Fuera de esta carpeta

- `Documentos/Control de acceso - respaldos`: copias completas del sistema antes de cada cambio grande (la última,
  «antes de ordenar en Advance Gym»).
- `Documentos/Control de acceso - vistas descartadas` y `Documentos/Control de acceso - opciones …`: los diseños que
  se reemplazaron y las opciones que se mostraron, con su imagen y su código.
- `Proyectos/Sistema Gimnasio`: prototipos anteriores de otro sistema de gimnasio (mesón y tótem). No son este sistema.

## Orden del código (26-11-2026)

- Se sacaron 147 estilos de diseños que ya no existen (Pagos y Cierre del día anteriores, la caja vieja, las tarjetas
  «paso», la hoja de Ajustes antigua, entre otros). Se comprobó que las siete pantallas y la ventana de cobro, en
  computador y en celular, se ven exactamente igual que antes.
- Se sacaron del código las acciones y el estado que solo usaban esos diseños viejos.
- Se quitaron las copias repetidas del logo y de la letra que tenía el generador del video, y los cuadros de revisión.
