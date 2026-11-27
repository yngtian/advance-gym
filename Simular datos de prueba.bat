@echo off
chcp 65001 >nul
title Simular datos de prueba - Control de Gimnasio Advance
cd /d "%~dp0sistema"
echo.
echo  Esto REEMPLAZA todos los datos del sistema por datos de prueba:
echo  unos 70 socios, 4 meses de pagos, 5 semanas de visitas y HOY un dia con mucho movimiento hasta este momento.
echo  Se conservan tu usuario, tu clave y los ajustes (planes, precios y horarios).
echo  Antes se guarda un respaldo en Documentos\Control de acceso - respaldos.
echo.
echo  Usalo con el gimnasio abierto (de dia). De madrugada, hoy quedaria vacio.
echo.
set /p RESPUESTA= Escribe S y Enter para seguir (cualquier otra cosa cancela):
if /I not "%RESPUESTA%"=="S" (
  echo  Cancelado: no se cambio nada.
  pause
  exit /b
)
node herramientas\simular-datos.cjs
echo.
pause
