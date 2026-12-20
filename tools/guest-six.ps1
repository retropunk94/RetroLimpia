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
 if(!$r.ok -or $r.version -ne $v -or ($v -eq '6.0.1' -and $r.checks.Count -ne 60)){throw 'smoke failed'}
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
 Report 'install 6.0.0'
 RunLab "$PSScriptRoot\old.exe" '/S' 420
 Report "installed $(VersionNow)"
 Smoke '6.0.0'
 Set-Content "$base\lab.txt" 'preserve'
 $env:RL_FEED=$PSScriptRoot
 $env:RL_VM_UPDATE='6.0.1'
 Report 'Tauri install'
 try{
 RunLab "$PSScriptRoot\plugin.exe" 'signed_round_trip --ignored --nocapture'
 for($i=0;$i -lt 90;$i++){if((VersionNow) -eq '6.0.1' -and !(Test-Path "$base\actualizacion-pendiente.txt")){break};Start-Sleep 1}
 Report "plugin version $(VersionNow) receiptPending=$(Test-Path "$base\actualizacion-pendiente.txt")"
 }catch{Report "FAIL plugin $_"}
 $proc=Get-Process retrolimpia-next -ErrorAction SilentlyContinue
 if(!$proc -or (Test-Path "$base\actualizacion-pendiente.txt")){throw "no relaunch or no receipt"};if($proc){Report 'PASS relaunched';[void]$proc.CloseMainWindow();if(!$proc.WaitForExit(15000)){throw 'close failed'}}
 if((VersionNow) -ne '6.0.1'){throw 'upgrade failed'}; if((Get-FileHash $app).Hash -ne (Get-FileHash "$PSScriptRoot\new.exe").Hash){throw 'app hash'}
 if((Get-Content "$base\lab.txt") -ne 'preserve'){throw 'state'}
 if((Get-ItemProperty $key).DisplayName -ne 'RetroLimpia 6'){throw 'branding'}
 $desktop=[Environment]::GetFolderPath('Desktop')
 if(Test-Path "$desktop\RetroLimpia 5.lnk"){throw 'old shortcut'}
 Report 'PASS hash and state, DisplayName and shortcut check'
 Smoke '6.0.1'
 Smoke '6.0.1' '--autoprueba --compacta --graficos-basicos'
 RemoveLabApp

 Report 'offline package'
 RunLab "$PSScriptRoot\offline.exe" '/S'
 Smoke '6.0.1'
 RemoveLabApp
 Report 'DONE'
}catch{Report "FAIL $_ $($_.InvocationInfo.ScriptLineNumber)"}finally{$port.Close()}
