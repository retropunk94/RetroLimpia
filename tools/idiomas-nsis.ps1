param([ValidateSet('x64','x86','arm64')][string[]]$Arquitecturas=@('x64','x86','arm64'))
# Tras generar los instaladores con Tauri y verificar los ejecutables en dist/qa/verify-*.
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$root=$PWD.Path
$v=(Get-Content src-tauri/tauri.conf.json -Raw|ConvertFrom-Json).version
$jobs=foreach($arch in $Arquitecturas){
 $rel=@{x64='';x86='i686-pc-windows-msvc/';arm64='aarch64-pc-windows-msvc/'}[$arch]
 foreach($base in 'src-tauri/target','dist/qa/offline51'){
  $dir=(Resolve-Path "$base/$($rel)release").Path
  [PSCustomObject]@{dir=$dir;arch=$arch;root=$root;v=$v}
 }
}
$jobs|ForEach-Object -Parallel {
 $ErrorActionPreference='Stop'
 $arch=$_.arch
 $dir=$_.dir
 $root=$_.root
 $ver=$_.v
 Set-Location "$dir/nsis/$arch"
 $src=(Resolve-Path "$root/dist/qa/verify-$arch/retrolimpia-next.exe").Path
 $nsi=Get-Content installer.nsi -Raw
 # La instalación interactiva conserva el selector. Un salto de versión
 # debe terminar aunque el usuario nunca seleccionara un idioma al instalar.
 $selector='!insertmacro MUI_LANGDLL_DISPLAY'
 if(!$nsi.Contains($selector)){throw "Falta el selector de idioma en $dir"}
 if(!$nsi.Contains('; RetroLimpia: idioma sin interacción')){
  $guard=@'
; RetroLimpia: idioma sin interacción
    ${If} $UpdateMode = 1
    ${OrIf} $PassiveMode = 1
    ${OrIf} ${Silent}
      ReadRegStr $0 HKCU "${MANUPRODUCTKEY}" "Installer Language"
      ${If} $0 != ""
        StrCpy $LANGUAGE $0
      ${EndIf}
    ${Else}
      !insertmacro MUI_LANGDLL_DISPLAY
    ${EndIf}
'@
  $nsi=$nsi.Replace($selector,$guard)
 }

 $nsi=$nsi -replace '(?m)^!define MAINBINARYSRCPATH [^\r\n]+',('!define MAINBINARYSRCPATH "'+$src+'"')
 $nsi=$nsi.Replace('SetCompressor /SOLID "lzma"','SetCompressor /SOLID "zlib"')
 foreach($match in [regex]::Matches($nsi,'!insertmacro MUI_LANGUAGE "(\w+)"')){
  $lang=$match.Groups[1].Value
  $content=(Get-Content "$lang.nsh" -Raw).Replace('{{product_name}}','${PRODUCTNAME}')
  if($lang -eq 'Polish' -and $content -notmatch 'LangString noPermissionToCloseApp'){
   $content+=[Environment]::NewLine+'LangString noPermissionToCloseApp ${LANG_POLISH} "Brak uprawnień do zamknięcia programu ${PRODUCTNAME}. Zamknij program i spróbuj ponownie."'+[Environment]::NewLine
  }
  $content|Set-Content "$lang.nsh" -Encoding utf8BOM
 }
 # El catálogo de esta versión incluye chooseHowToInstall en cada idioma.
 if((Get-ChildItem *.nsh|Where-Object {(Get-Content $_ -Raw) -match 'LangString chooseHowToInstall '}).Count -ne 14){throw "Traducción incompleta $dir"}
 $nsi=$nsi.Replace('LangString choowHowToInstall 0 ""','')
 (Get-Content pages/reinstall.nsh -Raw).Replace('$(choowHowToInstall)','$(chooseHowToInstall)')|Set-Content pages/reinstall.nsh -Encoding utf8BOM
 $nsi=& "$root/tools/marca-nsis.ps1" -Template $nsi -Folder $PWD.Path
 $nsi|Set-Content entrega.nsi -Encoding utf8BOM
 & "$env:LOCALAPPDATA/tauri/NSIS-3.13/makensis.exe" /V2 entrega.nsi > compilacion.log 2>&1
 if($LASTEXITCODE -or (Select-String 'warning 6040' compilacion.log)){throw "Error NSIS $dir"}
 $installer=Get-ChildItem "$dir/bundle/nsis" -Filter "*_$($ver)_$($arch)-setup.exe"
 Copy-Item nsis-output.exe $installer.FullName
 "OK $dir"
} -ThrottleLimit 3
