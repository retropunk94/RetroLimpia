$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
. ./scripts/common.ps1
$env:RL_FIXTURE=Join-Path $PWD 'dist/benchmark-5000'
[IO.Directory]::CreateDirectory($env:RL_FIXTURE) | Out-Null
foreach($n in 0..49){
 $p=Join-Path $env:RL_FIXTURE $n
 [IO.Directory]::CreateDirectory($p) | Out-Null
 foreach($f in 1..100){$file=Join-Path $p "$f.tmp";if(!(Test-Path -LiteralPath $file)){[IO.File]::WriteAllBytes($file,[byte[]]::new(512))}}
}
Get-PathSize $env:RL_FIXTURE
foreach($n in 1..7){$timer=[Diagnostics.Stopwatch]::StartNew();$size=Get-PathSize $env:RL_FIXTURE; $timer.Stop(); "PS $size $($timer.Elapsed.TotalMilliseconds)"}
cargo test --offline --manifest-path src-tauri/Cargo.toml measure -- --ignored --nocapture
