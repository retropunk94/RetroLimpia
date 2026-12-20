@echo off
setlocal
set "arch=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "arch=%PROCESSOR_ARCHITEW6432%"
set "rl="
if /i "%arch%"=="AMD64" set "rl=x64"
if /i "%arch%"=="x86" set "rl=x86"
if /i "%arch%"=="ARM64" set "rl=arm64"
if not defined rl goto error
set "app=%~dp0RetroLimpia-6.0.0-%rl%-portable.exe"
if not exist "%app%" goto error
if /i "%~1"=="--autoprueba" (
 "%app%" --autoprueba
 exit /b
)
if /i "%~1"=="--graficos-basicos" (
 start "" "%app%" --graficos-basicos
) else (
 start "" "%app%"
)
exit /b 0
:error
echo Extrae todos los archivos antes de iniciar. Se requiere Windows x64, x86 o ARM64.
pause
exit /b 1
