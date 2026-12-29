# PowerShell 7. Empaquetar las variantes generadas por la CLI de Tauri (por defecto, las tres).
param([ValidateSet('x64','x86','arm64')][string[]]$Arquitecturas=@('x64','x86','arm64'))
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$v=(Get-Content src-tauri/tauri.conf.json -Raw|ConvertFrom-Json).version
$root=$PWD.Path
[IO.Directory]::CreateDirectory((Join-Path $root "dist/$v"))|Out-Null
foreach($arch in $Arquitecturas){
 $rel=@{x64='';x86='i686-pc-windows-msvc/';arm64='aarch64-pc-windows-msvc/'}[$arch]
 $src="src-tauri/target/$($rel)release"
 $app=(Resolve-Path "$src/retrolimpia-next.exe").Path
 $installer=Get-Item "$src/bundle/nsis/RetroLimpia 5_$($v)_$($arch)-setup.exe"
 $test="dist/qa/verify-$arch"
 & dist/qa/full7z/7z.exe e $installer.FullName retrolimpia-next.exe "-o$test" -y *> $null
 if($LASTEXITCODE){throw 'Extracción fallida'}
 & python -c "import sys,pathlib; a,b=[pathlib.Path(f).read_bytes() for f in sys.argv[1:]];sys.exit(0 if a.count(b'_TYPE_VAR_UNK')==1 and a.replace(b'_TYPE_VAR_UNK',b'_TYPE_VAR_NSS')==b else 1)" $app "$test/retrolimpia-next.exe"
 if($LASTEXITCODE){throw "Contenido incorrecto $arch"}
 $dir="dist/qa/offline51/$($rel)release"
 $folder="$dir/nsis/$arch"
 [IO.Directory]::CreateDirectory((Join-Path $root $folder))|Out-Null
 [IO.Directory]::CreateDirectory((Join-Path $root "$dir/bundle/nsis"))|Out-Null
 Copy-Item "$src/nsis/$arch/*.nsh" -Destination $folder
 [IO.Directory]::CreateDirectory((Join-Path $root "$folder/pages"))|Out-Null
 Copy-Item "$src/nsis/$arch/pages/*.nsh" -Destination "$folder/pages"
 $runtime=if($arch -eq 'arm64'){Get-Item dist/qa/MicrosoftEdgeWebView2RuntimeInstallerARM64.exe}else{Get-ChildItem "$env:LOCALAPPDATA/tauri/$arch/*/MicrosoftEdgeWebView2RuntimeInstaller$($arch).exe"|Sort-Object LastWriteTime -Descending|Select-Object -First 1}
 $signature=Get-AuthenticodeSignature -LiteralPath $runtime.FullName
 if($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notlike 'CN=Microsoft Corporation,*'){throw 'WebView2 inválido'}
 $template=(Get-Content "$src/nsis/$arch/installer.nsi" -Raw).Replace('!define INSTALLWEBVIEW2MODE "downloadBootstrapper"','!define INSTALLWEBVIEW2MODE "offlineInstaller"').Replace('!define WEBVIEW2INSTALLERPATH ""',('!define WEBVIEW2INSTALLERPATH "'+$runtime.FullName+'"'))
 if(!$template.Contains('!define INSTALLWEBVIEW2MODE "offlineInstaller"') -or !$template.Contains($runtime.FullName)){throw 'Plantilla incompatible'}
 $template|Set-Content "$folder/installer.nsi" -Encoding utf8BOM
 Copy-Item $installer.FullName "$dir/bundle/nsis/$($installer.Name)"
}
& ./tools/idiomas-nsis.ps1 -Arquitecturas $Arquitecturas
foreach($arch in $Arquitecturas){
 $rel=@{x64='';x86='i686-pc-windows-msvc/';arm64='aarch64-pc-windows-msvc/'}[$arch]
 $dir="dist/qa/offline51/$($rel)release"
 Copy-Item "$dir/nsis/$arch/entrega.nsi" "$dir/nsis/$arch/installer.nsi"
 & ./tools/verificar-offline.ps1 $arch
}
& ./tools/paquete-5.ps1 -Arquitecturas $Arquitecturas
