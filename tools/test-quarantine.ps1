$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$env:ProgramData=Join-Path $PWD ("dist/qa/Prueba-cuarentena-"+[guid]::NewGuid())
$root=$env:ProgramData
$a=Join-Path $root 'ejemplo ñ.txt'
$b=Join-Path $root 'carpeta de prueba'
New-Item -Path $b -ItemType Directory -Force|Out-Null
Set-Content -LiteralPath $a -Value 'original'
Set-Content -LiteralPath "$b/archivo.txt" -Value 'conservar'
function Invoke-TemporaryCase($obj){
 $input64=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $obj -Depth 6 -Compress)))
 $json=& pwsh -NoProfile -File ./scripts/cuarentena.ps1 -P $input64 |Where-Object {$_ -like '@@RESULT *'}
 if(!$json){throw 'Falta respuesta'}
 $json.Substring(9)|ConvertFrom-Json
}
$q=Invoke-TemporaryCase @{accion='mover';items=@(@{tipo='archivo';ruta=$a},@{tipo='carpeta';ruta=$b});motivo='autoprueba'}
if($q.guardados -ne 2){throw 'Movimiento incompleto'}
Set-Content -LiteralPath $a -Value 'nuevo'
$r=Invoke-TemporaryCase @{accion='restaurar';id=$q.id}
if($r.restaurados -ne 1 -or (Get-Content -LiteralPath $a) -ne 'nuevo' -or (Get-Content -LiteralPath "$b/archivo.txt") -ne 'conservar'){throw "Colisión o restauración incompleta"}
Rename-Item -LiteralPath $a -NewName 'nuevo.txt'
$r=Invoke-TemporaryCase @{accion='restaurar';id=$q.id}
if(!$r.ok -or (Get-Content -LiteralPath $a) -ne 'original'){throw 'Error al recuperar el resto del lote'}
'OK cuarentena, colisión sin sobrescritura, restauración parcial, reintento y Unicode'
