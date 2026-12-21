# Limpieza de archivos basura. Solo toca cachés y temporales: nunca tus documentos,
# fotos, contraseñas ni historial del navegador.
# Acciones: analizar, limpiar
# Ojo: PowerShell no distingue mayúsculas ($P y $p serían la misma variable)
param([Alias('P')][string]$EntradaB64)
. "$PSScriptRoot\common.ps1"
$p = Read-Params $EntradaB64

function Get-BrowserCacheDirs {
    $dirs = @()
    foreach ($b in @("$env:LOCALAPPDATA\Google\Chrome\User Data", "$env:LOCALAPPDATA\Microsoft\Edge\User Data", "$env:LOCALAPPDATA\BraveSoftware\Brave-Browser\User Data")) {
        if (Test-Path -LiteralPath $b) {
            Get-ChildItem -LiteralPath $b -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq 'Default' -or $_.Name -like 'Profile *' } | ForEach-Object {
                foreach ($c in @('Cache\Cache_Data', 'Code Cache', 'GPUCache')) { $d = Join-Path $_.FullName $c; if (Test-Path -LiteralPath $d) { $dirs += $d } }
            }
        }
    }
    $ff = "$env:LOCALAPPDATA\Mozilla\Firefox\Profiles"
    if (Test-Path -LiteralPath $ff) {
        Get-ChildItem -LiteralPath $ff -Directory -ErrorAction SilentlyContinue | ForEach-Object { $d = Join-Path $_.FullName 'cache2'; if (Test-Path -LiteralPath $d) { $dirs += $d } }
    }
    return $dirs
}

# Cachés web de launchers y Discord (solo la caché: nunca juegos, partidas ni sesiones)
function Get-LauncherCacheDirs {
    # Solo carpetas que son caché pura. Nada de perfiles de navegador (ahí van las sesiones iniciadas).
    $l = @(
        "$env:LOCALAPPDATA\Steam\htmlcache\Cache", "$env:LOCALAPPDATA\Steam\htmlcache\Code Cache", "$env:LOCALAPPDATA\Steam\htmlcache\GPUCache",
        "$env:LOCALAPPDATA\Battle.net\Cache",
        "$env:APPDATA\discord\Cache", "$env:APPDATA\discord\Code Cache", "$env:APPDATA\discord\GPUCache"
    )
    $steam = (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
    if ($steam) { $l += (Join-Path ($steam -replace '/', '\') 'appcache\httpcache') }
    return @($l | Where-Object { Test-Path -LiteralPath $_ })
}

$categories = [ordered]@{
    temp_usuario  = @{ rutas = @($env:TEMP); color = 'verde' }
    temp_windows  = @{ rutas = @("$env:windir\Temp"); color = 'verde' }
    wu_cache      = @{ rutas = @("$env:windir\SoftwareDistribution\Download"); color = 'verde' }
    entrega       = @{ rutas = @("$env:windir\ServiceProfiles\NetworkService\AppData\Local\Microsoft\Windows\DeliveryOptimization\Cache"); color = 'verde' }
    informes      = @{ rutas = @("$env:ProgramData\Microsoft\Windows\WER\ReportArchive", "$env:ProgramData\Microsoft\Windows\WER\ReportQueue", "$env:LOCALAPPDATA\CrashDumps"); color = 'verde' }
    miniaturas    = @{ rutas = @("$env:LOCALAPPDATA\Microsoft\Windows\Explorer"); filtro = 'thumbcache_*.db'; color = 'verde' }
    navegadores   = @{ rutas = @(Get-BrowserCacheDirs); color = 'amarillo' }
    volcados      = @{ rutas = @("$env:windir\Minidump", "$env:windir\MEMORY.DMP"); color = 'amarillo' }
    papelera      = @{ rutas = @(); color = 'amarillo' }
    # Limpieza gamer: se vuelven a crear solas. Los shaders hacen que la primera partida tras limpiar
    # tarde un poco más en cargar (por eso es amarillo): útil si un juego va a tirones o tras cambiar de driver.
    shaders       = @{ rutas = @("$env:LOCALAPPDATA\D3DSCache", "$env:LOCALAPPDATA\NVIDIA\DXCache", "$env:LOCALAPPDATA\NVIDIA\GLCache", "$env:ProgramData\NVIDIA Corporation\NV_Cache", "$env:LOCALAPPDATA\AMD\DxCache", "$env:LOCALAPPDATA\AMD\DxcCache", "$env:LOCALAPPDATA\AMD\GLCache", "$env:LOCALAPPDATA\AMD\VkCache", "$env:LOCALAPPDATA\Intel\ShaderCache"); color = 'amarillo' }
    launchers     = @{ rutas = @(Get-LauncherCacheDirs); color = 'verde' }
}

function Get-RecycleSize {
    try {
        $sh = New-Object -ComObject Shell.Application
        $sum = [int64]0
        foreach ($i in $sh.NameSpace(10).Items()) { $sum += [int64]$i.Size }
        return $sum
    } catch { return [int64]0 }
}

# A category is complete only after its last file. Report counts between boundaries.
$labels = @{
 temp_usuario=@('Temporales del usuario','User temporary files')
 temp_windows=@('Temporales de Windows','Windows temporary files')
 wu_cache=@('Windows Update','Windows Update')
 entrega=@('Optimización de distribución','Delivery Optimization')
 informes=@('Informes de errores','Error reports')
 miniaturas=@('Miniaturas','Thumbnails')
 navegadores=@('Navegadores','Browsers')
 volcados=@('Volcados de memoria','Memory dumps')
 papelera=@('Papelera','Recycle Bin')
 shaders=@('Caché de gráficos','Shader cache')
 launchers=@('Tiendas y juegos','Launchers')
}
$meter = @{ files=0; removed=0; skipped=0; bytes=[int64]0; done=0; total=0; cancelled=$false; last=-1000 }
$estimated=[long]0
if ($p.accion -eq 'limpiar' -and ($p.estimados -is [int] -or $p.estimados -is [long]) -and $p.estimados -gt 0) { $estimated=$p.estimados }
$clock=[Diagnostics.Stopwatch]::StartNew()
function Show-CleanupProgress([switch]$Force) {
    if (!$Force -and ($clock.ElapsedMilliseconds - $meter.last) -lt 400) { return }
    $meter.last=$clock.ElapsedMilliseconds
    if ($env:RL_STOP_FILE -and [IO.File]::Exists($env:RL_STOP_FILE)) { $meter.cancelled=$true; return }
    $pct=[int][Math]::Floor(100*$meter.done/[Math]::Max(1,$meter.total))
    if ($estimated -gt 0 -and $meter.done -lt $meter.total) {
        $pct=[Math]::Min(99,[int][Math]::Floor(100*$meter.files/$estimated))
    }
    $data=@{pct=$pct;estimated=$estimated;msg=$stageEs;en=$stageEn;files=$meter.files;removed=$meter.removed;skipped=$meter.skipped;bytes=$meter.bytes;done=$meter.done;total=$meter.total}
    [Console]::Out.WriteLine('@@PROGRESS ' + ($data|ConvertTo-Json -Compress))
    [Console]::Out.Flush()
}
function Skip-Item($reason) {
    $meter.skipped++
    $reasons[$reason]++
}
function Get-Reason($err) {
    $code=$err.Exception.GetBaseException().HResult -band 65535
    switch ($code) {
        32 {'busy'} 33 {'busy'} 5 {'access'} 2 {'gone'} 3 {'gone'} default {'other'}
    }
}
function Measure-OrClean([string]$Path,[string]$Filter,[bool]$Remove) {
    $size=[int64]0
    if (!$Path -or $meter.cancelled) { return $size }
    try {
        $root=[IO.Path]::GetFullPath($Path).TrimEnd('\')
        if (!$root -or $root.Length -le 3 -or $root.StartsWith('\\') -or $root -in @($env:windir,$env:USERPROFILE,$env:LOCALAPPDATA,$env:APPDATA,$env:ProgramData,$env:ProgramFiles)) { return $size }
        if (![IO.Directory]::Exists($root) -and ![IO.File]::Exists($root)) { return $size }
        $current=$root
        while ($current) {
            if ([IO.File]::GetAttributes($current) -band [IO.FileAttributes]::ReparsePoint) { Skip-Item link; return $size }
            $parent=[IO.Directory]::GetParent($current)
            if (!$parent) { break }
            $current=$parent.FullName
        }
        $pending=[Collections.Generic.Stack[IO.FileSystemInfo]]::new()
        if ([IO.Directory]::Exists($root)) { $pending.Push([IO.DirectoryInfo]::new($root)) }
        else { $pending.Push([IO.FileInfo]::new($root)) }
        while ($pending.Count -and !$meter.cancelled) {
            $node=$pending.Pop()
            if (($clock.ElapsedMilliseconds - $meter.last) -ge 400) { Show-CleanupProgress; if ($meter.cancelled) { break } }
            try {
                $node.Refresh()
                if (!$node.Exists -or ($node.Attributes -band [IO.FileAttributes]::ReparsePoint)) { Skip-Item link; continue }
                if ($node -is [IO.DirectoryInfo]) {
                    $pattern=if ($Filter) {$Filter} else {'*'}
                    foreach ($entry in $node.EnumerateFileSystemInfos($pattern)) {
                        if (($clock.ElapsedMilliseconds - $meter.last) -ge 400) { Show-CleanupProgress; if ($meter.cancelled) { break } }
                        if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { Skip-Item link; continue }
                        if ($entry -is [IO.DirectoryInfo]) { if (!$Filter) { $pending.Push($entry) }; continue }
                        $meter.files++
                        if ($meter.files -eq 512) { Show-CleanupProgress -Force }
                        if (($meter.files % 128) -eq 0 -and $env:RL_STOP_FILE -and [IO.File]::Exists($env:RL_STOP_FILE)) { $meter.cancelled=$true; break }
                        try {
                            $len=$entry.Length
                            $size+=$len
                            if ($Remove) {
                                if ($entry.IsReadOnly) { Skip-Item readonly; continue }
                                $entry.Delete()
                                $meter.removed++
                                $meter.bytes+=$len
                            }
                        } catch { Skip-Item (Get-Reason $_) }
                    }
                } else {
                    $meter.files++
                    $size+=$node.Length
                    if ($Remove -and !$node.IsReadOnly) { $node.Delete(); $meter.bytes+=$size; $meter.removed++ }
                    elseif ($Remove) { Skip-Item readonly }
                }
            } catch { Skip-Item (Get-Reason $_) }
        }
    } catch { Skip-Item (Get-Reason $_) }
    return $size
}
function Measure-Special($cat,$key) {
    if ($key -eq 'papelera') { return Get-RecycleSize }
    $sum=[int64]0
    foreach ($path in $cat.rutas) { $sum+=Measure-OrClean $path '' $false }
    return $sum
}
$clean=$p.accion -eq 'limpiar'
if (!$clean -and $p.accion -ne 'analizar') { Send-Result @{ok=$false}; return }
$sel=@($categories.Keys | Where-Object { !$clean -or $_ -in @($p.categorias) })
$meter.total=$sel.Count
$out=[Collections.Generic.List[object]]::new()
foreach ($k in $sel) {
    $startCount=$meter.files
    $priorBytes=$meter.bytes
    $reasons=@{}
    $cat=$categories[$k]
    $stageEs=$(if ($clean) {'Limpiando · '} else {'Midiendo · '})+$labels[$k][0]
    $stageEn=$(if ($clean) {'Cleaning · '} else {'Measuring · '})+$labels[$k][1]
    Show-CleanupProgress -Force
    if ($meter.cancelled) { break }
    $size=[int64]0
    if ($clean -and ($k -eq 'papelera' -or ($k -eq 'entrega' -and (Get-Command Delete-DeliveryOptimizationCache -ErrorAction SilentlyContinue)))) {
        $before=Measure-Special $cat $k
        if ($meter.cancelled) { break }
        $stageEs='Esperando a Windows · '+$labels[$k][0]
        $stageEn='Waiting for Windows · '+$labels[$k][1]
        Show-CleanupProgress -Force
        if ($meter.cancelled) { break }
        try {
            if ($k -eq 'papelera') { Clear-RecycleBin -Force -ErrorAction Stop }
            else { Delete-DeliveryOptimizationCache -Force -ErrorAction Stop | Out-Null }
        } catch { Skip-Item (Get-Reason $_) }
        $after=Measure-Special $cat $k
        if (!$meter.cancelled) { $meter.bytes+=[Math]::Max([int64]0,[int64]($before-$after)) }
    } elseif ($k -eq 'papelera') { $size=Get-RecycleSize }
    else {
        $stopped=@()
        try {
            if ($clean -and $k -eq 'wu_cache') {
                foreach ($svc in @(Get-Service wuauserv,bits -ErrorAction Stop | Where-Object Status -eq Running)) {
                    Stop-Service -Name $svc.Name -ErrorAction Stop
                    $stopped+=$svc.Name
                }
                Show-CleanupProgress -Force
            }
            foreach ($r in $cat.rutas) {
                if ($meter.cancelled) { break }
                $size+=Measure-OrClean $r $cat.filtro $clean
            }
        } catch { Skip-Item (Get-Reason $_); Send-Log 'aviso' 'Se omitió una categoría.' }
        finally { foreach ($svc in $stopped) { Start-Service -Name $svc -ErrorAction SilentlyContinue } }
    }
    if ($meter.cancelled) { break }
    $out.Add(@{id=$k;archivos=($meter.files-$startCount);tamano=$size;color=$cat.color;liberado=($meter.bytes-$priorBytes);motivos=$reasons})
    $meter.done++
}
if ($clean) { Write-RLLog ("Limpieza: {0} archivos, {1} bytes, omitidos {2}, cancelada {3}" -f $meter.removed,$meter.bytes,$meter.skipped,$meter.cancelled) }
if (!$meter.cancelled) { $stageEs='Listo';$stageEn='Done';Show-CleanupProgress -Force }
Send-Result @{categorias=$out.ToArray();liberado=$meter.bytes;eliminados=$meter.removed;omitidos=$meter.skipped;cancelado=$meter.cancelled}
