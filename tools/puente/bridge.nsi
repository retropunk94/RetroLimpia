Unicode true
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"
!addplugindir "${PLUGINS}"
Name "RetroLimpia 4.0.16"
Icon "..\..\src-tauri\icons\icon.ico"
SilentInstall silent
CRCCheck force
SetCompress off
VIProductVersion "4.0.16.0"
VIAddVersionKey "FileVersion" "4.0.16.0"
VIAddVersionKey "FileDescription" "RetroLimpia - migración a 6.0.4"
VIAddVersionKey "ProductVersion" "4.0.16"
VIAddVersionKey "LegalCopyright" "Retropunk94"
!define OLD "Software\Microsoft\Windows\CurrentVersion\Uninstall\937de2a7-1be0-502c-a12d-660d812639ab"
!define NEW "Software\Microsoft\Windows\CurrentVersion\Uninstall\RetroLimpia 5"
!define APP "$LOCALAPPDATA\RetroLimpia 5\retrolimpia-next.exe"
!define OK "$LOCALAPPDATA\RetroLimpia5\puente-4.ok"
!ifdef STUB
OutFile "..\..\dist\qa\bridge\RetroLimpia.exe"
RequestExecutionLevel user
Section
  ${GetParameters} $7
  ; The old reminder task must not duplicate the new per-user startup.
  StrCmp $7 "--background" done
  UserInfo::GetAccountType
  Pop $0
  StrCmp $0 "Admin" 0 user
    StrCmp $7 "/interactive" fail
    nsis_tauri_utils::RunAsUser "$EXEPATH" "/interactive"
    Goto done
  user:
  System::Call 'kernel32::CreateMutexW(p 0,i 0,w "Local\RetroLimpiaBridge4016")p.r9 ?e'
  Pop $0
  StrCmp $0 183 done
  SetRegView 64
  ReadRegStr $1 HKCU "${NEW}" "DisplayVersion"
  StrCmp $1 "" install
  IfFileExists "${APP}" 0 fail
  nsis_tauri_utils::SemverCompare "$1" "6.0.4"
  Pop $2
  StrCmp $2 1 launch
  StrCmp $1 "6.0.4" 0 fail
  IfFileExists "${OK}" launch migrate
  install:
  ; ReadRegStr sets the NSIS error flag for a clean per-user installation.
  ClearErrors
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  File /oname=setup.exe "..\..\dist\6.0.4\RetroLimpia-6.0.4-x64-setup.exe"
  IfErrors fail
  SetOutPath "$EXEDIR"
  ClearErrors
  ExecWait '"$PLUGINSDIR\setup.exe" /S' $3
  IfErrors fail
  StrCmp $3 0 0 fail
  ReadRegStr $1 HKCU "${NEW}" "DisplayVersion"
  StrCmp $1 "6.0.4" 0 fail
  migrate:
  ClearErrors
  SetOutPath "$LOCALAPPDATA\RetroLimpia 5"
  Exec '"${APP}" --migrar-4'
  IfErrors fail
  Goto done
  launch:
  ClearErrors
  SetOutPath "$LOCALAPPDATA\RetroLimpia 5"
  Exec '"${APP}"'
  IfErrors fail
  Goto done
  fail:
  WriteRegStr HKCU "Software\Retropunk94\Puente" "Error" "Version=$1 Setup=$3"
  SetErrorLevel 1
  done:
SectionEnd
!else
OutFile "..\..\dist\puente-604\4.0.16\RetroLimpia-Instalador-4.0.16.exe"
RequestExecutionLevel admin
Section
  ${IfNot} ${RunningX64}
    SetErrorLevel 1633
    Quit
  ${EndIf}
  SetRegView 64
  ReadRegStr $0 HKLM "${OLD}" "DisplayVersion"
  StrCmp $0 "4.0.15" 0 fail
  ReadRegStr $1 HKLM "${OLD}" "DisplayIcon"
  ${GetParent} "$1" $INSTDIR
  StrCmp $1 "$INSTDIR\RetroLimpia.exe,0" 0 fail
  IfFileExists "$INSTDIR\resources\app.asar" 0 fail
  IfFileExists "$INSTDIR\RetroLimpia-4.0.15.exe" fail
  GetDLLVersion "$INSTDIR\RetroLimpia.exe" $2 $3
  IntCmp $2 262144 0 fail fail
  IntCmp $3 983040 0 fail fail
  IfFileExists "$APPDATA\RetroLimpia\ajustes.json" 0 fail
  ; La 6 ya se instaló y migró en un intento anterior, pero no se llegó a cambiar el lanzador
  ; (por ejemplo, si RetroLimpia.exe seguía en uso). Antes eso hacía fallar todos los intentos
  ; siguientes y la 4.0.15 se quedaba en bucle "actualizando". Ahora se termina el cambio.
  IfFileExists "${OK}" 0 fresh
  IfFileExists "${APP}" 0 fail
  ClearErrors
  SetOutPath "$INSTDIR"
  SetOverwrite on
  File /oname=RL4016.exe "..\..\dist\qa\bridge\RetroLimpia.exe"
  IfErrors fail
  StrCpy $4 0
  Goto finish
  fresh:
  IfFileExists "$INSTDIR\RL4016.exe" fail
  ClearErrors
  SetOutPath "$INSTDIR"
  SetOverwrite off
  File /oname=RL4016.exe "..\..\dist\qa\bridge\RetroLimpia.exe"
  IfErrors fail
  nsis_tauri_utils::RunAsUser "$INSTDIR\RL4016.exe" "/interactive"
  StrCpy $4 0
  wait:
    Sleep 1000
    IntOp $4 $4 + 1
    IntCmp $4 210 rollback
    IfFileExists "${OK}" 0 wait
    FileOpen $5 "${OK}" r
    FileRead $5 $6
    FileClose $5
    StrCpy $6 $6 6
    StrCmp $6 "6.0.4 " 0 wait
    IfFileExists "${APP}" 0 wait
  finish:
    ClearErrors
    Rename "$INSTDIR\RetroLimpia.exe" "$INSTDIR\RetroLimpia-4.0.15.exe"
    IfErrors 0 renamed
    ; RetroLimpia.exe puede seguir abierto unos segundos: se reintenta hasta 210 s en total
    Sleep 1000
    IntOp $4 $4 + 1
    IntCmp $4 210 rollback
    Goto finish
  renamed:
    Rename "$INSTDIR\RL4016.exe" "$INSTDIR\RetroLimpia.exe"
    IfErrors restore
    WriteRegStr HKLM "${OLD}" "DisplayVersion" "4.0.16"
    WriteRegStr HKLM "${OLD}" "DisplayName" "RetroLimpia 4.0.16 (puente)"
    Goto done
  restore:
    Rename "$INSTDIR\RetroLimpia-4.0.15.exe" "$INSTDIR\RetroLimpia.exe"
  rollback:
    Delete "$INSTDIR\RL4016.exe"
  fail:
    SetErrorLevel 1
  done:
SectionEnd
!endif
