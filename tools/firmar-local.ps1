param([string]$Paquete,[switch]$Inicializar)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
$cli=Join-Path $root 'dist\qa\node_modules\.bin\tauri.cmd'
$dir=Join-Path $env:LOCALAPPDATA 'Retropunk94\FirmaRetroLimpia5'
$key=Join-Path $dir 'publicacion.dpapi'
$pub=Join-Path $root 'src-tauri\updater.pub'
if($Inicializar){
 if((Test-Path $pub) -or (Test-Path $key)){throw 'Ya existe la firma. No se sobrescribe.'}
 [IO.Directory]::CreateDirectory($dir)|Out-Null
 $f=Join-Path $dir ([guid]::NewGuid().ToString()+'.tmp')
 try{
  & $cli signer generate --ci -w $f *> $null
  if($LASTEXITCODE -ne 0 -or !(Test-Path "$f.pub")){throw 'Fallo al generar'}
  $safe=ConvertTo-SecureString ([IO.File]::ReadAllText($f).Trim()) -AsPlainText -Force
  [IO.File]::WriteAllText($key,($safe|ConvertFrom-SecureString))
  [IO.File]::WriteAllText($pub,[IO.File]::ReadAllText("$f.pub").Trim())
  Write-Output 'Firma local preparada. Respalda la clave protegida con tu cuenta Windows.'
 }finally{
  if(Test-Path -LiteralPath $f){Remove-Item -LiteralPath $f}
  if(Test-Path -LiteralPath "$f.pub"){Remove-Item -LiteralPath "$f.pub"}
 }
 return
}
if(!$Paquete){throw 'Indica un paquete para firmar.'}
$path=(Resolve-Path -LiteralPath $Paquete).Path
$v=(Get-Content "$root\src-tauri\tauri.conf.json" -Raw|ConvertFrom-Json).version
$oldKey=$env:TAURI_SIGNING_PRIVATE_KEY
$oldPassword=$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD
try{
 $env:TAURI_SIGNING_PRIVATE_KEY=ConvertFrom-SecureString (ConvertTo-SecureString ([IO.File]::ReadAllText($key))) -AsPlainText
 $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD=''
 & node (Join-Path $root 'dist/qa/node_modules/@tauri-apps/cli/tauri.js') signer sign --app-version $v --password= $path *> $null
 if($LASTEXITCODE -ne 0 -or !(Test-Path "$path.sig")){throw 'No se pudo firmar el archivo'}
 Write-Output "Firma de actualización creada para $v"
}finally{
 $env:TAURI_SIGNING_PRIVATE_KEY=$oldKey
 $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD=$oldPassword
}
