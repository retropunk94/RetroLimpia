$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$result = [ordered]@{issues=@();disks=@();events=@();screens=@();skipped=@();graphics=@();battery=@();updates=@()}
function Publish-Snapshot {
 $copy=@{}; foreach ($key in $result.Keys) { $copy[$key]=$result[$key] }
 $copy.skipped=@($result.skipped)+@($args)
 $copy.partial=$true
 [Console]::WriteLine(($copy | ConvertTo-Json -Compress -Depth 5))
 [Console]::Out.Flush()
}

Publish-Snapshot 'Dispositivos' 'Gráficos' 'Monitores' 'Estado físico de discos' 'Batería' 'Eventos del sistema' 'Historial de Windows Update'
try {
 $result.issues=@(Get-CimInstance Win32_PnPEntity -Filter 'ConfigManagerErrorCode <> 0 AND Present = TRUE' -OperationTimeoutSec 8 | Select-Object -First 80 @{n='device';e={$_.Name}},@{n='code';e={[int]$_.ConfigManagerErrorCode}},@{n='class';e={$_.PNPClass}})
} catch {$result.skipped+='Dispositivos'}
Publish-Snapshot 'Gráficos' 'Monitores' 'Estado físico de discos' 'Batería' 'Eventos del sistema' 'Historial de Windows Update'
try {
 $result.graphics=@(Get-CimInstance Win32_VideoController -OperationTimeoutSec 8 | Select-Object Name,DriverVersion,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate)
} catch {$result.skipped+='Gráficos'}
Publish-Snapshot 'Monitores' 'Estado físico de discos' 'Batería' 'Eventos del sistema' 'Historial de Windows Update'
try {
 $result.screens=@(Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorID -Filter 'Active = TRUE' -OperationTimeoutSec 8 | ForEach-Object {
 [pscustomobject]@{model=(-join ($_.UserFriendlyName | Where-Object {$_ -gt 0} | ForEach-Object {[char]$_}));maker=(-join ($_.ManufacturerName | Where-Object {$_ -gt 0} | ForEach-Object {[char]$_}))}
 })
} catch {$result.skipped+='Monitores'}
Publish-Snapshot 'Estado físico de discos' 'Batería' 'Eventos del sistema' 'Historial de Windows Update'
try {
 $result.disks=@(Get-PhysicalDisk | ForEach-Object {[pscustomobject]@{name=$_.FriendlyName;type=[string]$_.MediaType;health=[string]$_.HealthStatus;size=[double]$_.Size}})
} catch {$result.skipped+='Estado físico de discos'}
Publish-Snapshot 'Batería' 'Eventos del sistema' 'Historial de Windows Update'
try {
 $result.battery=@(Get-CimInstance Win32_Battery -OperationTimeoutSec 8 | Select-Object EstimatedChargeRemaining,BatteryStatus)
} catch {$result.skipped+='Batería'}
Publish-Snapshot 'Eventos del sistema' 'Historial de Windows Update'
try {
 $result.events=@(Get-WinEvent -FilterHashtable @{LogName='System';Id=41,1074,1001;StartTime=(Get-Date).AddDays(-30)} -MaxEvents 150 | Where-Object {
 ($_.Id -eq 41 -and $_.ProviderName -eq 'Microsoft-Windows-Kernel-Power') -or ($_.Id -eq 1074 -and $_.ProviderName -eq 'User32') -or ($_.Id -eq 1001 -and $_.ProviderName -match 'WER-SystemErrorReporting|BugCheck')
 } | Select-Object -First 40 | ForEach-Object {
 $code='';if($_.Id -eq 41 -and $_.Properties[0].Value){$code='0x{0:X8}' -f [long]$_.Properties[0].Value}
 [pscustomobject]@{id=$_.Id;date=$_.TimeCreated.ToString('yyyy-MM-dd HH:mm');code=$code}
 })
} catch {if($_.FullyQualifiedErrorId -notlike 'NoMatchingEventsFound*'){$result.skipped+='Eventos del sistema'}}
Publish-Snapshot 'Historial de Windows Update'
try {
 $search=(New-Object -ComObject Microsoft.Update.Session).CreateUpdateSearcher()
 $n=[Math]::Min(40,$search.GetTotalHistoryCount())
 if($n -gt 0){
 $result.updates=@($search.QueryHistory(0,$n) | ForEach-Object {
 [pscustomobject]@{title=$_.Title;date=$_.Date.ToLocalTime().ToString('yyyy-MM-dd HH:mm');code=[int]$_.ResultCode;operation=[int]$_.Operation;id=$_.UpdateIdentity.UpdateID;revision=$_.UpdateIdentity.RevisionNumber}
 })
 }
} catch {$result.skipped+='Historial de Windows Update'}
[Console]::WriteLine(($result | ConvertTo-Json -Compress -Depth 5))
