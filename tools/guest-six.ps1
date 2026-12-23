$ErrorActionPreference='Stop'
if($env:COMPUTERNAME -ne 'RLVM51' -or !(Test-Path C:\Lab\scripts\cuarentena.ps1)){throw 'VM only'}
$port=New-Object System.IO.Ports.SerialPort COM1,115200,None,8,one
$port.Open()
function Report($s){$port.WriteLine("$(Get-Date -Format HH:mm:ss) $s");Write-Output $s}
$base="$env:LOCALAPPDATA\RetroLimpia5"
$app="$env:LOCALAPPDATA\RetroLimpia 5\retrolimpia-next.exe"
$key='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\RetroLimpia 5'
function VersionNow{(Get-ItemProperty $key -ErrorAction SilentlyContinue).DisplayVersion}
function RunLab($file,$arguments,$sec=180){
 $p=Start-Process -FilePath $file -ArgumentList $arguments -PassThru -WorkingDirectory $work
 $h=$p.Handle; if(!$p.WaitForExit(1000*$sec)){throw "Timeout $file"}
 if($p.ExitCode){throw "$file exit $($p.ExitCode)"}
}
function Smoke($v,$params='--autoprueba'){
 $file="$base\autoprueba.json"
 if(Test-Path $file){Move-Item $file "$work\$([guid]::NewGuid()).json"}
 RunLab $app $params 100
 $r=Get-Content $file -Raw|ConvertFrom-Json
 if(!$r.ok -or $r.version -ne $v -or ($v -eq '6.0.4' -and $r.checks.Count -ne 60)){throw 'smoke failed'}
 Report "PASS $v $params checks=$($r.checks.Count)"
}
function RemoveLabApp{
 RunLab "$env:LOCALAPPDATA\RetroLimpia 5\uninstall.exe" '/S'
 for($i=0;$i -lt 45;$i++){if(!(Test-Path $app) -and !(Test-Path $key)){Report 'PASS uninstall';return};Start-Sleep 1}
 throw 'uninstall'
}
try{
 Report "BOOT $([Environment]::OSVersion) PS $($PSVersionTable.PSVersion)"

 $work=Join-Path $env:TEMP "RL-verify"
 New-Item $work -ItemType Directory -Force|Out-Null
 Report "elevated=$(([Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator))"
 if(Test-Path $app){throw 'dirty vm'}
 Report (& D:\test-game.ps1 -Source D:\modojuego.ps1)
 function ModuleResult($file,$parameters){
   $encoded=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($parameters|ConvertTo-Json -Compress)))
   $lines=& powershell.exe -NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File $file -P $encoded
   $line=$lines|Where-Object {$_ -like '@@RESULT *'}|Select-Object -Last 1
   if(!$line){throw "No result $file"}
   $line.Substring(9)|ConvertFrom-Json
 }
 $prev=$env:TEMP
 $env:TEMP=Join-Path $work 'clean-test'
 New-Item $env:TEMP -ItemType Directory -Force|Out-Null
 try{
   $c=@{accion='limpiar';categorias=@('temp_usuario')}
   [IO.File]::WriteAllBytes("$env:TEMP\free.bin",[byte[]]::new(77))
   $stream=[IO.File]::Open("$env:TEMP\busy.bin",'Create','ReadWrite','None')
   $stream.SetLength(55)
   try{$r=ModuleResult D:\limpieza.ps1 $c}finally{$stream.Dispose()}
   if($r.liberado -ne 77 -or $r.categorias[0].motivos.busy -ne 1){throw "cleanup $($r|ConvertTo-Json -Depth 6 -Compress)"}
   $r=ModuleResult D:\limpieza.ps1 $c
   if($r.liberado -ne 55 -or $r.omitidos){throw 'cleanup retry'}
   Report 'PASS cleanup reason, retry and bytes'
   $before=(& powercfg /getactivescheme) -join ' '
   $r=ModuleResult D:\modojuego.ps1 @{accion='activar';intensidad='suave';cerrar=@();prueba=$true}
   if(!$r.ok -or $r.yaActivo){throw 'activate'}
   $r=ModuleResult D:\modojuego.ps1 @{accion='restaurar';prueba=$true;reabrir=$false}
   if(!$r.ok -or $r.nada -or (Test-Path "$env:TEMP\rl-modojuego-prueba.json") -or ((& powercfg /getactivescheme) -join ' ') -ne $before){throw 'restore'}
   Report 'PASS game mode and original power plan'
   $legacy=Join-Path $env:TEMP 'rl-modojuego-prueba.json'
   @{activo=$true;desde=(Get-Date).ToString('o');servicios=@('bits');reg=@();prioridades=@();intensidad='atope'}|ConvertTo-Json|Set-Content $legacy -Encoding UTF8
   $r=ModuleResult D:\modojuego.ps1 @{accion='restaurar';prueba=$true;reabrir=$false}
   if(!$r.ok -or (Test-Path $legacy)){throw 'legacy BITS lock'}
   $view=ModuleResult D:\modojuego.ps1 @{accion='listar';prueba=$true}
   if($view.activo -or ($r.serviciosPendientes.Count -and $view.serviciosPendientes -notcontains 'bits')){throw 'legacy service warning'}
   Report "PASS BITS legacy state, game inactive, pending=$($view.serviciosPendientes.Count)"
   $r=ModuleResult D:\modojuego.ps1 @{accion='activar';intensidad='atope';cerrar=@();prueba=$true}
   if(!$r.ok -or $r.estado.servicios.Count){throw 'unexpected service suspension'}
   $r=ModuleResult D:\modojuego.ps1 @{accion='restaurar';prueba=$true;reabrir=$false}
   if(!$r.ok -or (Test-Path $legacy)){throw "all out restore $($r.pendientes)"}
   Report 'PASS all out, no suspended services'
 }finally{$env:TEMP=$prev}
 Report 'install 6.0.3'
 RunLab "$PSScriptRoot\old.exe" '/S' 420
 Report "installed $(VersionNow)"
 Smoke '6.0.3'
 Set-Content "$base\lab.txt" 'preserve'
 $env:RL_FEED=$PSScriptRoot
 $env:RL_VM_UPDATE='6.0.4'
 Report 'Tauri install'
 try{
 RunLab "$PSScriptRoot\plugin.exe" 'signed_round_trip --ignored --nocapture'
 for($i=0;$i -lt 90;$i++){if((VersionNow) -eq '6.0.4' -and !(Test-Path "$base\actualizacion-pendiente.txt")){break};Start-Sleep 1}
 Report "plugin version $(VersionNow) receiptPending=$(Test-Path "$base\actualizacion-pendiente.txt")"
 }catch{Report "FAIL plugin $_"}
 $proc=Get-Process retrolimpia-next -ErrorAction SilentlyContinue
 if(!$proc -or (Test-Path "$base\actualizacion-pendiente.txt")){throw "no relaunch or no receipt"};if($proc){Report 'PASS relaunched';[void]$proc.CloseMainWindow();if(!$proc.WaitForExit(15000)){throw 'close failed'}}
 if((VersionNow) -ne '6.0.4'){throw 'upgrade failed'}; if((Get-FileHash $app).Hash -ne (Get-FileHash "$PSScriptRoot\new.exe").Hash){throw 'app hash'}
 if((Get-Content "$base\lab.txt") -ne 'preserve'){throw 'state'}
 if((Get-ItemProperty $key).DisplayName -ne 'RetroLimpia 6'){throw 'branding'}
 $desktop=[Environment]::GetFolderPath('Desktop')
 if(Test-Path "$desktop\RetroLimpia 5.lnk"){throw 'old shortcut'}
 Report 'PASS hash and state, DisplayName and shortcut check'
 Smoke '6.0.4'
 Smoke '6.0.4' '--autoprueba --compacta --graficos-basicos'
 RemoveLabApp

 Report 'manual repair over installed 6.0.3 with stale game state'
 RunLab "$PSScriptRoot\old.exe" '/S'
 $dir=Join-Path $env:ProgramData 'RetroLimpia'
 New-Item $dir -ItemType Directory -Force|Out-Null
 $file=Join-Path $dir 'modojuego-estado.json'
 if(Test-Path $file){throw 'dirty game profile'}
 @{activo=$true;desde=(Get-Date).ToString('o');servicios=@('bits');reg=@();prioridades=@();intensidad='atope'}|ConvertTo-Json|Set-Content $file -Encoding UTF8
 $hash=(Get-FileHash $file).Hash
 $setup=Get-ChildItem D:\RetroLimpia-6.0.4-*-setup.exe|Select-Object -First 1
 RunLab $setup.FullName '/S'
 if((VersionNow) -ne '6.0.4' -or $hash -ne (Get-FileHash $file).Hash){throw 'overinstall'}
 $r=ModuleResult D:\modojuego.ps1 @{accion='restaurar';reabrir=$false}
 if(!$r.ok -or (Test-Path $file)){throw 'overinstall restore'}
 Report 'PASS direct repair with existing 6.0.3 state'
 RemoveLabApp
 Report 'offline package'
 RunLab "$PSScriptRoot\offline.exe" '/S'
 Smoke '6.0.4'
 RemoveLabApp
 Report 'DONE'
}catch{Report "FAIL $_ $($_.InvocationInfo.ScriptLineNumber)"}finally{$port.Close()}
