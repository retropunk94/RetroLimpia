param([ValidateSet('x64','x86','arm64')][string]$Arch)
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$v=(Get-Content src-tauri/tauri.conf.json -Raw|ConvertFrom-Json).version
$folder=@{x64='';x86='i686-pc-windows-msvc/';arm64='aarch64-pc-windows-msvc/'}[$Arch]
$dir="dist/qa/offline51/"+$folder+"release"
$installer=Get-ChildItem "$dir/bundle/nsis" -Filter "*_$($v)_$($Arch)-setup.exe"
if(!$installer){throw "Falta instalador para $Arch"}
$out="dist/qa/check-offline-$Arch"
& dist/qa/full7z/7z.exe e $installer.FullName '*WebView*.exe' 'retrolimpia-next.exe' -r "-o$out" -y *> $null
if($LASTEXITCODE){throw "Extracción incorrecta de $Arch"}
$runtime=Get-ChildItem $out -Filter "*WebView*.exe"
if(!$runtime){throw 'Falta WebView2'}
$s=Get-AuthenticodeSignature -LiteralPath $runtime.FullName
if($s.Status -ne 'Valid' -or $s.SignerCertificate.Subject -notlike 'CN=Microsoft Corporation,*'){throw 'Firma del componente inválida'}
if((Get-FileHash "$out/retrolimpia-next.exe").Hash -ne (Get-FileHash "dist/qa/verify-$Arch/retrolimpia-next.exe").Hash){throw 'Contenido diferente'}
$source=Get-Content "$dir/nsis/$Arch/installer.nsi" |Select-String '^!define WEBVIEW2INSTALLERPATH "(.+)"'
$path=$source.Matches[0].Groups[1].Value
if($path -notlike "*Installer$($Arch).exe" -or (Get-FileHash $path).Hash -ne (Get-FileHash $runtime.FullName).Hash){throw "Revisar componente $path"}
Copy-Item $installer.FullName "dist/$v/RetroLimpia-$v-$Arch-offline.exe"
Write-Output "Verificado $Arch con $($runtime.Name) de Microsoft"
