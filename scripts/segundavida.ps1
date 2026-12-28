# Segunda vida: revisa por qué el PC va lento y aplica mejoras seguras, una a una y reversibles.
# Pensado para PCs viejitos o que rinden mal, pero funciona igual en cualquier equipo:
# lo que se recomienda depende de lo que se detecta (memoria, tipo de disco, portátil o no...).
# Antes de cambiar algo se guarda cómo estaba en segundavida-respaldo.json; "restaurar" lo devuelve.
# Acciones: analizar, aplicar (ids), restaurar (ids)
# Ojo: PowerShell no distingue mayúsculas ($P y $p serían la misma variable)
param([Alias('P')][string]$EntradaB64)
. "$PSScriptRoot\common.ps1"
$p = Read-Params $EntradaB64

$adv = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced'
$desk = 'HKCU:\Control Panel\Desktop'
$esAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$prueba = [bool]$p.prueba
$respaldoFile = if ($prueba) { Join-Path $env:TEMP 'rl-segundavida-prueba.json' } else { Get-RLFile 'segundavida-respaldo.json' }
$HP = '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c'   # plan "Alto rendimiento" de Windows

# Ajustes de registro: k clave, n nombre, v valor, t tipo (DWord por defecto, String o Binary)
$REG = [ordered]@{
    efectos = @(
        @{ k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\VisualEffects'; n = 'VisualFXSetting'; v = 3 },
        # Quita animaciones y sombras pero deja letras suavizadas y miniaturas (se ve bien y va rápido)
        @{ k = $desk; n = 'UserPreferencesMask'; v = 'kBIDgBAAAAA='; t = 'Binary' },
        @{ k = "$desk\WindowMetrics"; n = 'MinAnimate'; v = '0'; t = 'String' },
        @{ k = $adv; n = 'TaskbarAnimations'; v = 0 },
        @{ k = 'HKCU:\Software\Microsoft\Windows\DWM'; n = 'EnableAeroPeek'; v = 0 })
    transparencia = @(@{ k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize'; n = 'EnableTransparency'; v = 0 })
    segundoplano = @(
        @{ k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications'; n = 'GlobalUserDisabled'; v = 1 },
        @{ k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Search'; n = 'BackgroundAppGlobalToggle'; v = 0 })
    grabacion = @(
        @{ k = 'HKCU:\System\GameConfigStore'; n = 'GameDVR_Enabled'; v = 0 },
        @{ k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\GameDVR'; n = 'AppCaptureEnabled'; v = 0 })
    widgets = @(
        @{ k = $adv; n = 'TaskbarDa'; v = 0 },
        @{ k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Feeds'; n = 'ShellFeedsTaskbarViewMode'; v = 2 })
    menus = @(@{ k = $desk; n = 'MenuShowDelay'; v = '120'; t = 'String' })
    # Sensor de almacenamiento: Windows borra solo temporales y la papelera vieja una vez al mes
    sentido = @(
        @{ k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\StorageSense\Parameters\StoragePolicy'; n = '01'; v = 1 },
        @{ k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\StorageSense\Parameters\StoragePolicy'; n = '2048'; v = 30 },   # cada mes
        @{ k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\StorageSense\Parameters\StoragePolicy'; n = '04'; v = 1 },      # temporales
        @{ k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\StorageSense\Parameters\StoragePolicy'; n = '08'; v = 1 },      # papelera...
        @{ k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\StorageSense\Parameters\StoragePolicy'; n = '256'; v = 30 })    # ...de más de 30 días (Descargas nunca)
    p2p = @(@{ k = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization'; n = 'DODownloadMode'; v = 0; admin = $true })
}
if ($prueba) {
    $REG = [ordered]@{ efectos = @(@{ k = 'HKCU:\Software\RetroLimpiaPrueba'; n = 'Fx'; v = 3 }, @{ k = 'HKCU:\Software\RetroLimpiaPrueba'; n = 'Mask'; v = 'kBIDgBAAAAA='; t = 'Binary' }, @{ k = 'HKCU:\Software\RetroLimpiaPrueba\Sub'; n = 'Txt'; v = '0'; t = 'String' }) }
}

function Read-Respaldo { $h = @{}; if (Test-Path -LiteralPath $respaldoFile) { try { (Get-Content -LiteralPath $respaldoFile -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $h[$_.Name] = $_.Value } } catch {} }; $h }
function Save-Respaldo($h) { [IO.File]::WriteAllText($respaldoFile, ($h | ConvertTo-Json -Depth 4)) }
# La coma evita que PowerShell deshaga los valores binarios en una lista de números
function Get-Val($k, $n) { try { , ((Get-ItemProperty -LiteralPath $k -Name $n -ErrorAction Stop).$n) } catch { $null } }
function ConvertTo-Comp($v) { if ($v -is [byte[]]) { [Convert]::ToBase64String($v) } else { [string]$v } }
function Test-Reg($id) { foreach ($x in $REG[$id]) { $v = Get-Val $x.k $x.n; if ($null -eq $v -or (ConvertTo-Comp $v) -ne [string]$x.v) { return $false } }; $true }
function Set-Reg($x, $valor, $tipo) {
    if (-not (Test-Path -LiteralPath $x.k)) { New-Item -Path $x.k -Force -ErrorAction Stop | Out-Null }
    if (-not $tipo) { $tipo = 'DWord' }
    $dato = switch ($tipo) { 'Binary' { [Convert]::FromBase64String([string]$valor) } 'String' { [string]$valor } default { [int]$valor } }
    New-ItemProperty -LiteralPath $x.k -Name $x.n -PropertyType $tipo -Value $dato -Force -ErrorAction Stop | Out-Null
}
# StartMode como Win32_Service (Auto, Manual, Disabled), pero mucho más rápido
function Get-Servicio($n) { $s = Get-Service -Name $n -ErrorAction SilentlyContinue; if (-not $s) { return $null }; [pscustomobject]@{ StartMode = $(switch ([string]$s.StartType) { 'Automatic' { 'Auto' } 'Disabled' { 'Disabled' } default { 'Manual' } }) } }
function Get-PlanActivo { $t = (powercfg /getactivescheme) 2>$null | Out-String; if ($t -match '([0-9a-f]{8}-[0-9a-f-]{27})') { $Matches[1] } else { '' } }

# ---------------- Qué tiene este PC ----------------
function Get-Equipo {
    $cs = Get-CimInstance Win32_ComputerSystem -ErrorAction SilentlyContinue
    $os = Get-CimInstance Win32_OperatingSystem -ErrorAction SilentlyContinue
    # Procesador y disco por el camino rápido (Win32_Processor y Get-Partition tardan más de un segundo cada uno)
    $cpuNombre = [string](Get-ItemProperty 'HKLM:\HARDWARE\DESCRIPTION\System\CentralProcessor\0' -ErrorAction SilentlyContinue).ProcessorNameString
    $ram = [Math]::Round([double]$cs.TotalPhysicalMemory / 1GB, 1)
    $libreRam = [Math]::Round([double]$os.FreePhysicalMemory / 1MB, 1)
    $disco = 'desconocido'
    try {
        $ns = 'root\Microsoft\Windows\Storage'
        $part = Get-CimInstance -Namespace $ns -ClassName MSFT_Partition -Filter ("DriveLetter='" + $env:SystemDrive.Substring(0, 1) + "'") -ErrorAction Stop | Select-Object -First 1
        $pd = Get-CimInstance -Namespace $ns -ClassName MSFT_PhysicalDisk -Filter ("DeviceId='" + $part.DiskNumber + "'") -ErrorAction Stop | Select-Object -First 1
        # MediaType: 3 = HDD, 4 = SSD. BusType 17 = NVMe (siempre SSD)
        if ($pd) { $disco = if ([int]$pd.MediaType -eq 3) { 'HDD' } elseif ([int]$pd.MediaType -eq 4 -or [int]$pd.BusType -eq 17) { 'SSD' } else { 'desconocido' } }
    } catch {}
    $vol = Get-CimInstance Win32_LogicalDisk -Filter ("DeviceID='" + $env:SystemDrive + "'") -ErrorAction SilentlyContinue
    $libre = if ($vol.Size) { [Math]::Round(100 * $vol.FreeSpace / $vol.Size) } else { 100 }
    $bateria = [bool](Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue)
    $dias = if ($os.LastBootUpTime) { [Math]::Round(((Get-Date) - $os.LastBootUpTime).TotalDays, 1) } else { 0 }
    # Programas al encender, sin contar los que ya desactivaste (Windows los apunta en StartupApproved)
    $apagados = @{}
    foreach ($h in 'HKCU', 'HKLM') { foreach ($s in 'Run', 'Run32', 'StartupFolder') {
        $k = "$($h):\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\$s"
        try { $it = Get-Item -LiteralPath $k -ErrorAction Stop; foreach ($n in $it.GetValueNames()) { $b = $it.GetValue($n); if ($b -is [byte[]] -and $b.Length -and ($b[0] -band 1)) { $apagados[($n -replace '\.lnk$', '')] = 1 } } } catch {} } }
    $arranque = @(Get-CimInstance Win32_StartupCommand -ErrorAction SilentlyContinue | Where-Object { -not $apagados.ContainsKey(($_.Name -replace '\.lnk$', '')) }).Count
    $nucleos = [Environment]::ProcessorCount
    # Perfil: viejita (poca memoria, disco mecánico o 2 núcleos), modesta o potente
    $perfil = if ($ram -le 4.5 -or $disco -eq 'HDD' -or $nucleos -le 2) { 'viejita' } elseif ($ram -le 8.5 -or $nucleos -le 4) { 'modesta' } else { 'potente' }
    [pscustomobject]@{
        ram = $ram; ramLibre = $libreRam; disco = $disco; libre = $libre; libreGB = [Math]::Round([double]$vol.FreeSpace / 1GB, 1)
        cpu = $cpuNombre.Trim(); nucleos = $nucleos; windows = [string]$os.Caption; build = [int]$os.BuildNumber
        portatil = $bateria; dias = $dias; arranque = $arranque; perfil = $perfil; admin = $esAdmin
        plan = (Get-PlanActivo)
    }
}

# ---------------- Analizar ----------------
function Get-Mejoras($eq) {
    $r = New-Object System.Collections.Generic.List[object]
    $lento = $eq.perfil -ne 'potente'
    function Add($id, $nivel, $aplicado, $tipo = 'ajuste', $extra = @{}) {
        $o = [ordered]@{ id = $id; nivel = $(if ($aplicado) { 'bien' } else { $nivel }); aplicado = [bool]$aplicado; tipo = $tipo }
        foreach ($k in $extra.Keys) { $o[$k] = $extra[$k] }
        $r.Add([pscustomobject]$o)
    }
    if ($prueba) { Add 'efectos' 'recomendado' (Test-Reg 'efectos'); return $r.ToArray() }
    Add 'efectos' $(if ($lento) { 'recomendado' } else { 'opcional' }) (Test-Reg 'efectos')
    Add 'transparencia' $(if ($lento) { 'recomendado' } else { 'opcional' }) (Test-Reg 'transparencia')
    Add 'segundoplano' $(if ($eq.ram -le 8.5) { 'recomendado' } else { 'opcional' }) (Test-Reg 'segundoplano')
    Add 'grabacion' $(if ($lento) { 'recomendado' } else { 'opcional' }) (Test-Reg 'grabacion')
    Add 'widgets' $(if ($eq.ram -le 8.5) { 'recomendado' } else { 'opcional' }) (Test-Reg 'widgets')
    Add 'menus' 'opcional' (Test-Reg 'menus')
    Add 'sentido' $(if ($eq.libre -lt 25) { 'recomendado' } else { 'opcional' }) (Test-Reg 'sentido')
    # Energía: en sobremesa, alto rendimiento; en portátil se deja equilibrado (la batería importa)
    if (-not $eq.portatil) { Add 'energia' $(if ($lento) { 'recomendado' } else { 'opcional' }) ($eq.plan -eq $HP) }
    # Con disco mecánico, SysMain y el indexado pueden tener el disco al 100%
    $sm = Get-Servicio 'SysMain'; $ws = Get-Servicio 'WSearch'
    if ($eq.disco -eq 'HDD' -and $sm) { Add 'sysmain' 'opcional' ($sm.StartMode -eq 'Disabled') 'ajuste' @{ admin = $true } }
    if ($eq.disco -eq 'HDD' -and $ws) { Add 'indexado' 'opcional' ($ws.StartMode -ne 'Auto') 'ajuste' @{ admin = $true } }
    Add 'p2p' 'opcional' (Test-Reg 'p2p') 'ajuste' @{ admin = $true }
    # Hibernación: el archivo hiberfil.sys ocupa varios GB; solo se ofrece si falta espacio
    $hib = Test-Path -LiteralPath (Join-Path $env:SystemDrive 'hiberfil.sys')
    if ($eq.libre -lt 15 -and $hib) { Add 'hibernacion' 'recomendado' $false 'ajuste' @{ admin = $true } }
    # Memoria virtual: si alguien la apagó en un PC con poca RAM, los programas se cierran solos
    try { $auto = (Get-CimInstance Win32_ComputerSystem).AutomaticManagedPagefile; $pf = @(Get-CimInstance Win32_PageFileUsage -ErrorAction SilentlyContinue).Count
        if (-not $auto -and $pf -eq 0) { Add 'paginacion' 'importante' $false 'ajuste' @{ admin = $true } } } catch {}
    # Acciones de un solo paso (no hay nada que deshacer)
    Add 'disco' 'recomendado' $false 'accion' @{ admin = $true; disco = $eq.disco }
    if ($eq.dias -ge 5) { Add 'reiniciar' 'recomendado' $false 'consejo' @{ dias = $eq.dias } }
    if ($eq.arranque -ge 6) { Add 'arranque' $(if ($eq.arranque -ge 10) { 'recomendado' } else { 'opcional' }) $false 'enlace' @{ n = $eq.arranque; vista = 'arranque' } }
    if ($eq.libre -lt 15) { Add 'espacio' 'importante' $false 'enlace' @{ libre = $eq.libre; vista = 'limpieza' } }
    Add 'bloat' 'opcional' $false 'enlace' @{ vista = 'programas' }
    if ($eq.ram -le 4.5) { Add 'memoria' 'consejo' $false 'consejo' @{ ram = $eq.ram } }
    if ($eq.disco -eq 'HDD') { Add 'ssd' 'consejo' $false 'consejo' }
    $r.ToArray()
}

# ---------------- Aplicar y restaurar ----------------
# Que los efectos visuales y el menú se noten ya, sin cerrar sesión: se avisa a Windows del cambio
function Update-Escritorio {
    if ($prueba) { return }
    try {
        if (-not ('RL.Escritorio' -as [type])) {
            Add-Type -Namespace RL -Name Escritorio -MemberDefinition @'
[DllImport("user32.dll", SetLastError = true)] public static extern bool SystemParametersInfo(uint a, uint u, IntPtr p, uint f);
[DllImport("user32.dll", SetLastError = true)] public static extern bool SystemParametersInfo(uint a, uint u, int[] p, uint f);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, UIntPtr w, string l, uint f, uint t, out UIntPtr r);
'@
        }
        $mask = Get-Val $desk 'UserPreferencesMask'
        $b0 = if ($mask -is [byte[]] -and $mask.Length) { [int]$mask[0] } else { 0x9E }
        $min = [int]([string](Get-Val "$desk\WindowMetrics" 'MinAnimate') -ne '0')
        # SPI: animación de menús (0x1003), listas desplegables (0x1005), desplazamiento suave (0x1007), minimizar (0x0049)
        foreach ($x in @(@(0x1003, 2), @(0x1005, 4), @(0x1007, 8))) { [void][RL.Escritorio]::SystemParametersInfo($x[0], 0, [IntPtr][int](($b0 -band $x[1]) -ne 0), 3) }
        [void][RL.Escritorio]::SystemParametersInfo(0x0049, 8, [int[]]@(8, $min), 3)
        $ms = [int]([string](Get-Val $desk 'MenuShowDelay')); if ($ms -gt 0) { [void][RL.Escritorio]::SystemParametersInfo(0x006B, $ms, [IntPtr]::Zero, 3) }
        $r = [UIntPtr]::Zero
        foreach ($area in 'WindowMetrics', 'ImmersiveColorSet', 'TraySettings') { [void][RL.Escritorio]::SendMessageTimeout([IntPtr]0xffff, 0x1A, [UIntPtr]::Zero, $area, 2, 1500, [ref]$r) }
    } catch { Write-RLLog ('Segunda vida: aviso a Windows fallido: ' + $_.Exception.Message) }
}
function Invoke-Mejora($id, $resp) {
    if ($REG.Contains($id)) {
        foreach ($x in $REG[$id]) {
            if ($x.admin -and -not $esAdmin) { return 'admin' }
            $clave = $x.k + '|' + $x.n; $actual = Get-Val $x.k $x.n
            if (-not $resp.ContainsKey($clave)) { $resp[$clave] = @{ existe = ($null -ne $actual); valor = $(if ($null -ne $actual) { ConvertTo-Comp $actual }); t = $(if ($actual -is [byte[]]) { 'Binary' } elseif ($actual -is [string]) { 'String' } else { 'DWord' }) }; Save-Respaldo $resp }
            Set-Reg $x $x.v $x.t
        }
        return 'ok'
    }
    switch ($id) {
        'energia' {
            if (-not $resp.ContainsKey('plan')) { $resp['plan'] = Get-PlanActivo; Save-Respaldo $resp }
            powercfg /setactive $HP 2>$null | Out-Null
            if ((Get-PlanActivo) -ne $HP) { powercfg -duplicatescheme $HP $HP 2>$null | Out-Null; powercfg /setactive $HP 2>$null | Out-Null }
            if ((Get-PlanActivo) -eq $HP) { 'ok' } else { 'no' }
        }
        { $_ -in 'sysmain', 'indexado' } {
            if (-not $esAdmin) { return 'admin' }
            $n = if ($id -eq 'sysmain') { 'SysMain' } else { 'WSearch' }; $s = Get-Servicio $n
            if (-not $s) { return 'no' }
            if (-not $resp.ContainsKey("svc|$n")) { $resp["svc|$n"] = [string]$s.StartMode; Save-Respaldo $resp }
            $modo = if ($id -eq 'sysmain') { 'Disabled' } else { 'Manual' }
            Set-Service -Name $n -StartupType $modo -ErrorAction Stop
            if ($id -eq 'sysmain') { Stop-Service -Name $n -Force -ErrorAction SilentlyContinue }
            'ok'
        }
        'hibernacion' { if (-not $esAdmin) { return 'admin' }; $resp['hib'] = 'on'; Save-Respaldo $resp; powercfg /hibernate off 2>$null | Out-Null; 'ok' }
        'paginacion' {
            if (-not $esAdmin) { return 'admin' }
            $resp['pagefile'] = 'manual'; Save-Respaldo $resp
            Get-CimInstance Win32_ComputerSystem | Set-CimInstance -Property @{ AutomaticManagedPagefile = $true } -ErrorAction Stop; 'ok'
        }
        'disco' {
            if (-not $esAdmin) { return 'admin' }
            $l = $env:SystemDrive.Substring(0, 1)
            Send-Log 'paso' 'Optimizando el disco del sistema (puede tardar unos minutos)...' 'Optimizing the system drive (may take a few minutes)...'
            if ($p.disco -eq 'HDD') { Optimize-Volume -DriveLetter $l -Defrag -ErrorAction Stop } else { Optimize-Volume -DriveLetter $l -ReTrim -ErrorAction Stop }
            'ok'
        }
        default { 'no' }
    }
}
function Undo-Mejora($id, $resp) {
    if ($REG.Contains($id)) {
        foreach ($x in $REG[$id]) {
            if ($x.admin -and -not $esAdmin) { return 'admin' }
            $clave = $x.k + '|' + $x.n
            if ($resp.ContainsKey($clave)) {
                $o = $resp[$clave]
                if ($o.existe) { Set-Reg $x $o.valor $o.t } else { Remove-ItemProperty -LiteralPath $x.k -Name $x.n -ErrorAction SilentlyContinue }
                $resp.Remove($clave)
            } else { Remove-ItemProperty -LiteralPath $x.k -Name $x.n -ErrorAction SilentlyContinue }
        }
        return 'ok'
    }
    switch ($id) {
        'energia' { $g = [string]$resp['plan']; if (-not $g) { $g = '381b4222-f694-41f0-9685-ff5bb260df2e' }; powercfg /setactive $g 2>$null | Out-Null; $resp.Remove('plan'); 'ok' }
        { $_ -in 'sysmain', 'indexado' } {
            if (-not $esAdmin) { return 'admin' }
            $n = if ($id -eq 'sysmain') { 'SysMain' } else { 'WSearch' }
            $m = [string]$resp["svc|$n"]; $t = switch ($m) { 'Manual' { 'Manual' } 'Disabled' { 'Disabled' } default { 'Automatic' } }
            Set-Service -Name $n -StartupType $t -ErrorAction Stop
            if ($t -eq 'Automatic') { Start-Service -Name $n -ErrorAction SilentlyContinue }
            $resp.Remove("svc|$n"); 'ok'
        }
        'hibernacion' { if (-not $esAdmin) { return 'admin' }; powercfg /hibernate on 2>$null | Out-Null; $resp.Remove('hib'); 'ok' }
        'paginacion' { 'ok' }   # volver a apagar la memoria virtual nunca es buena idea
        default { 'no' }
    }
}

switch ($p.accion) {
    'analizar' {
        Send-Progress 10 'Mirando qué tiene tu PC por dentro...' 'Looking inside your PC...'
        $eq = Get-Equipo
        Send-Progress 60 'Buscando lo que lo frena...' 'Finding what slows it down...'
        $m = Get-Mejoras $eq
        Send-Progress 100 'Listo' 'Done'
        Send-Result @{ equipo = $eq; mejoras = @($m) }
    }
    { $_ -in 'aplicar', 'restaurar' } {
        $resp = Read-Respaldo
        $ids = @($p.ids); $i = 0
        $res = foreach ($id in $ids) {
            $i++
            Send-Progress ([int](100 * ($i - 0.5) / [Math]::Max(1, $ids.Count))) ('Paso ' + $i + ' de ' + $ids.Count + ': ' + $id) ('Step ' + $i + ' of ' + $ids.Count + ': ' + $id)
            $estado = try { if ($p.accion -eq 'aplicar') { Invoke-Mejora $id $resp } else { Undo-Mejora $id $resp } } catch { 'error: ' + $_.Exception.Message }
            Send-Log $(if ($estado -eq 'ok') { 'ok' } else { 'aviso' }) ($id + ': ' + $estado)
            [pscustomobject]@{ id = $id; estado = [string]$estado; ok = ($estado -eq 'ok') }
        }
        Save-Respaldo $resp
        if (@($ids | Where-Object { $_ -in 'efectos', 'menus', 'transparencia', 'widgets' }).Count) { Update-Escritorio }
        Write-RLLog ('Segunda vida ' + $p.accion + ': ' + ($ids -join ', '))
        Send-Result @{ resultados = @($res); respaldo = @($resp.Keys).Count }
    }
    default { Send-Result @{ error = 'accion desconocida' } }
}
