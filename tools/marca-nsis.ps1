param([string]$Template,[string]$Folder)
$ErrorActionPreference='Stop'
# Mantener las rutas y claves de las instalaciones existentes.
foreach($field in 'Name','VIAddVersionKey "ProductName"','VIAddVersionKey "FileDescription"','WriteRegStr SHCTX "${UNINSTKEY}" "DisplayName"'){
 $token=$field+' "${PRODUCTNAME}"'
 if(!$Template.Contains($token)){throw "Plantilla NSIS inesperada: $field"}
 $Template=$Template.Replace($token,($field+' "RetroLimpia 6"'))
}
$old='${PRODUCTNAME}.lnk'
$new='RetroLimpia 6.lnk'
$links=(Get-Content (Join-Path $Folder 'shortcuts.nsh') -Raw).Replace($old,$new)
foreach($path in '$DESKTOP','$SMPROGRAMS','$SMPROGRAMS\$AppStartMenuFolder'){
 $function=if($path -eq '$DESKTOP'){'Function CreateOrUpdateDesktopShortcut'}else{'Function CreateOrUpdateStartMenuShortcut'}
 if(!$links.Contains($function)){throw "Falta $function"}
 $move=@"
  `${IfNot} `${FileExists} "$path\$new"
    !insertmacro IsShortcutTarget "$path\$old" "`$INSTDIR\`${MAINBINARYNAME}.exe"
    Pop `$ShortcutTargetMatches
    `${If} `$ShortcutTargetMatches = 1
      Rename "$path\$old" "$path\$new"
    `${EndIf}
  `${EndIf}
"@
 $links=$links.Replace($function,($function+"`r`n"+$move))
}
$links|Set-Content (Join-Path $Folder 'shortcuts-6.nsh') -Encoding utf8BOM
$Template.Replace($old,$new).Replace('!include "shortcuts.nsh"','!include "shortcuts-6.nsh"')
