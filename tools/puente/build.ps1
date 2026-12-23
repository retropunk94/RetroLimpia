$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot\..\.."
$out='dist/puente-604/4.0.16'
New-Item -ItemType Directory -Force $out,dist/qa/bridge|Out-Null
$pkg=(Resolve-Path dist/6.0.4/RetroLimpia-6.0.4-x64-setup.exe).Path
$env:RL_PACKAGE_TEST=$pkg
cargo test --offline --locked --manifest-path src-tauri/Cargo.toml check_package -- --ignored
if($LASTEXITCODE){throw 'Firma de Tauri'}
$plugin="$env:LOCALAPPDATA\tauri\NSIS-plugins\nsis_tauri_utils-0.6.1\Plugins\x86-unicode"
foreach($mode in 'STUB','BRIDGE'){
 & "$env:LOCALAPPDATA\tauri\NSIS-3.13\makensis.exe" /V2 "/DPLUGINS=$plugin" "/D$mode" tools/puente/bridge.nsi
 if($LASTEXITCODE){throw "NSIS $mode"}
}
$name='RetroLimpia-Instalador-4.0.16.exe'
$f=Get-Item "$out/$name"
$sha=[Convert]::ToBase64String([Security.Cryptography.SHA512]::HashData([IO.File]::ReadAllBytes($f.FullName)))
@"
version: 4.0.16
files:
  - url: $name
    sha512: $sha
    size: $($f.Length)
path: $name
sha512: $sha
releaseDate: '$([datetime]::UtcNow.ToString('o'))'
"@ |Set-Content "$out/latest.yml" -Encoding utf8
Get-FileHash $f,"$out/latest.yml" |ForEach-Object {"$($_.Hash)  $(Split-Path $_.Path -Leaf)"}|Set-Content "$out/SHA256.txt" -Encoding ascii
Get-Content "$out/SHA256.txt"
