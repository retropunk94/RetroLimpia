# No modifica el equipo. Prueba la rama de restauración con dobles en memoria.
param([string]$Source="$PSScriptRoot\..\scripts\modojuego.ps1")
$ErrorActionPreference='Stop'
$src=Get-Content -LiteralPath $Source -Raw -Encoding UTF8
$a=$src.IndexOf("    'restaurar' {")
$b=$src.IndexOf("    default {",$a)
if ($a -lt 0 -or $b -lt 0) {throw 'Missing restore'}
$block=[scriptblock]::Create("switch ('restaurar') {"+$src.Substring($a,$b-$a)+'}')
$state=@{activo=$true;desde=(Get-Date).ToString('o');plan=[guid]::NewGuid().ToString();servicios=@('bits');reg=@();prioridades=@()}
$p=@{reabrir=$false}
$estadoFile='mock'
function Leer-Estado { $state }
function Send-Result($v) { $v }
function Send-Progress {}
function Write-RLLog {}
function powercfg { if (!$fail) {$state.plan} }
function Get-Service { @{Status=if($fail){'Stopped'}else{'Running'}} }
function Start-Service { $script:attempts++;throw 'simulated' }
function Remove-Item { if (!$locked) {$script:exists=$false} }
function Test-Path { $script:exists }
function Get-Process { $sample }
$script:attempts=0
$script:exists=$true
$fail=$true
$r=& $block
if($r.ok -or $r.pendientes.Count -ne 2 -or !$exists -or $attempts -ne 2){throw 'False success or retry error'}
$fail=$false
$locked=$true
$r=& $block
if($r.ok -or !$exists){throw 'State still present'}
$locked=$false
$sample=[pscustomobject]@{StartTime=(Get-Date);PriorityClass='High'}
$sample|Add-Member ScriptMethod Refresh {}
$state.prioridades=@(@{id=123;inicio='1';original='Normal'})
$r=& $block
if(!$r.ok -or $exists -or $sample.PriorityClass -ne 'High'){throw 'PID reuse'}
$script:exists=$true
$state.prioridades[0].inicio=$sample.StartTime.ToFileTimeUtc().ToString()
$r=& $block
if(!$r.ok -or $exists -or $sample.PriorityClass -ne 'Normal'){throw 'Priority'}
$state.servicios=@('bits')
$state.plan=$null
$state.prioridades=@()
$fail=$true
$exists=$true
$serviceFile=Join-Path $env:TEMP ([guid]::NewGuid().ToString()+'.json')
try {
  $r=& $block
  if(!$r.ok -or $exists -or $r.serviciosPendientes -notcontains 'bits' -or ![IO.File]::Exists($serviceFile)){throw 'BITS held game mode open'}
  $p.soloServicios=$true
  $r=& $block
  if($r.ok -or $r.pendientes -notcontains 'bits' -or ![IO.File]::Exists($serviceFile)){throw 'lost retry'}
  $fail=$false
  $r=& $block
  if(!$r.ok -or [IO.File]::Exists($serviceFile)){throw 'service retry'}
  $p.soloServicios=$false
} finally { [IO.File]::Delete($serviceFile) }
$state=$null
$script:exists=$true
$r=& $block
if($r.ok -or !$exists){throw 'Invalid state discarded'}
'PASS BITS legacy exit, persistent service retry, recovery retry, service and plan failure, locked state, reused PID, priority, invalid state'
