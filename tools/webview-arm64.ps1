$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$runtime=Join-Path $PWD 'dist/qa/MicrosoftEdgeWebView2RuntimeInstallerARM64.exe'
if(!(Test-Path $runtime)){
 $r=Invoke-WebRequest 'https://go.microsoft.com/fwlink/?linkid=2099616' -OutFile $runtime -PassThru
 if($r.BaseResponse.RequestMessage.RequestUri.AbsolutePath -notlike '*/MicrosoftEdgeWebView2RuntimeInstallerARM64.exe'){throw 'Destino inesperado'}
}
$s=Get-AuthenticodeSignature $runtime
if($s.Status -ne 'Valid' -or $s.SignerCertificate.Subject -notlike 'CN=Microsoft Corporation,*'){throw 'Firma inválida'}
$app=(Resolve-Path 'dist/qa/verify-arm64/retrolimpia-next.exe').Path
$v=(Get-Content src-tauri/tauri.conf.json -Raw|ConvertFrom-Json).version
$dir=(Resolve-Path dist/qa/offline51/aarch64-pc-windows-msvc/release).Path
$dest=Join-Path $dir "bundle/nsis/RetroLimpia 5_$($v)_arm64-setup.exe"
Push-Location "$dir/nsis/arm64"
try{
 $nsis=Get-Content installer.nsi
 $nsis=$nsis -replace '^!define WEBVIEW2INSTALLERPATH .*$',('!define WEBVIEW2INSTALLERPATH "'+$runtime+'"')
 $nsis=$nsis -replace '^!define MAINBINARYSRCPATH .*$',('!define MAINBINARYSRCPATH "'+$app+'"')
 $nsis|Set-Content installer.nsi -Encoding utf8BOM
 & "$env:LOCALAPPDATA/tauri/NSIS-3.13/makensis.exe" /V2 installer.nsi
 if($LASTEXITCODE){throw 'Error de NSIS'}
 Copy-Item nsis-output.exe $dest
}finally{Pop-Location}
& ./tools/verificar-offline.ps1 arm64
