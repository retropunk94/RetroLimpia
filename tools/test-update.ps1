# Pruebas de descarga local y verificación. No abre el instalador.
param([ValidateSet('x64','x86','arm64')][string]$Arquitectura='x64')
$ErrorActionPreference='Stop'
Push-Location "$PSScriptRoot/.."
$prev=$env:RL_FEED
$prevMode=$env:RL_VM_UPDATE
try {
 $env:RL_VM_UPDATE=$null
 $env:RL_FEED=(Resolve-Path 'dist/6.0.2').Path
 $target=@{x64='x86_64';x86='i686';arm64='aarch64'}[$Arquitectura]
 $dest=if($target -eq ((rustc -vV |Select-String "^host: ").Line.Split(" ")[1].Split("-")[0])){@()}else{@("--target","$target-pc-windows-msvc")}
 & cargo test --locked --offline @dest --manifest-path src-tauri/Cargo.toml signed_round_trip -- --ignored --nocapture
 if($LASTEXITCODE){throw 'Falló la prueba de descarga y firma'}
} finally {
 $env:RL_FEED=$prev
 $env:RL_VM_UPDATE=$prevMode
 Pop-Location
}
