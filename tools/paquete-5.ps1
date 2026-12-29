param([ValidateSet('x64','x86','arm64')][string[]]$Arquitecturas=@('x64','x86','arm64'))
# Ejecutar desde PowerShell 7 después de compilar las tres variantes con Tauri.
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$v=(Get-Content src-tauri/tauri.conf.json -Raw|ConvertFrom-Json).version
$out="dist/$v"
[IO.Directory]::CreateDirectory((Join-Path $PWD $out))|Out-Null
$manifest=[ordered]@{version=$v;notes='Segunda vida para PCs viejitos o lentos, Mi PC va lento AHORA, desinstalación sin rastros, perfiles al formatear, diseño Grafito neón y casi cero consumo minimizado.';pub_date=[DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ');platforms=[ordered]@{}}
foreach($entry in @(@('x64','x86_64','',0x8664),@('x86','i686','i686-pc-windows-msvc/',0x14c),@('arm64','aarch64','aarch64-pc-windows-msvc/',0xaa64))|Where-Object {$_[0] -in $Arquitecturas}){
 $arch,$platform,$folder,$machine=$entry
 $dir="src-tauri/target/"+$folder+"release"

 $installer=@(Get-ChildItem "$dir/bundle/nsis" -Filter "*_$($v)_*-setup.exe")
 if($installer.Count -ne 1){throw "Paquete incorrecto $arch"}
 $name="RetroLimpia-$v-$arch"
 $file="$out/$name-setup.exe"
 $portable="$out/$name-portable.exe"
 Copy-Item -LiteralPath $installer[0].FullName -Destination $file
 Copy-Item -LiteralPath "$dir/retrolimpia-next.exe" -Destination $portable
 $bytes=[IO.File]::ReadAllBytes((Resolve-Path $portable))
 if([BitConverter]::ToUInt16($bytes,[BitConverter]::ToInt32($bytes,60)+4) -ne $machine){throw "Arquitectura incorrecta $arch"}
 $test="dist/qa/verify-$arch"
 & dist/qa/full7z/7z.exe e $file retrolimpia-next.exe "-o$test" -y *> $null
 if($LASTEXITCODE){throw "Error de extracción $arch"}
 # Tauri cambia únicamente la marca de formato del ejecutable al empaquetarlo.
 & python -c "import sys,pathlib; a,b=[pathlib.Path(f).read_bytes() for f in sys.argv[1:]];sys.exit(0 if a.count(b'_TYPE_VAR_UNK')==1 and a.replace(b'_TYPE_VAR_UNK',b'_TYPE_VAR_NSS')==b else 1)" $portable "$test/retrolimpia-next.exe"
 if($LASTEXITCODE){throw "Contenido incorrecto $arch"}
 & ./tools/firmar-local.ps1 -Paquete $file
 $env:RL_PACKAGE_TEST=(Resolve-Path $file).Path
 & cargo test --offline --locked --manifest-path src-tauri/Cargo.toml check_package -- --ignored
 if($LASTEXITCODE){throw 'Firma inválida'}
 $manifest.platforms["windows-$platform"]=@{signature=(Get-Content "$file.sig" -Raw).Trim();url="https://github.com/retropunk94/RetroLimpia/releases/download/v$v/$name-setup.exe"}
 Write-Output "Comprobados instalador, arquitectura y firma de $arch"
}
[IO.File]::WriteAllText((Join-Path $PWD "$out/latest.json"),($manifest|ConvertTo-Json -Depth 6),[Text.UTF8Encoding]::new($false))
Copy-Item LICENSE,ui/fonts/OFL-audiowide.txt,VERIFICACION-6.md -Destination $out
& python -X utf8 tools/distribucion.py
if ($LASTEXITCODE){throw "No se pudieron verificar los archivos"}
