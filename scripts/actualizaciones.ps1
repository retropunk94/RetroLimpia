# Actualizaciones SOLO desde fuentes oficiales:
#  - Windows Update (Windows, seguridad y drivers certificados por Microsoft)
#  - winget (el gestor oficial de apps de Microsoft) para programas
# Acciones: buscar, instalarWU, winget
# Ojo: PowerShell no distingue mayúsculas ($P y $p serían la misma variable)
param([Alias('P')][string]$EntradaB64)
. "$PSScriptRoot\common.ps1"
$p = Read-Params $EntradaB64

function Get-Winget {
    $cmd = Get-Command winget.exe -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $alt = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\winget.exe'
    if (Test-Path -LiteralPath $alt) { return $alt }
    return $null
}

# Actualizaciones de prueba de Microsoft ("Preview", "versión preliminar"): siempre opcionales, nunca en "todo"
function Test-Preliminar($u) { return ([string]$u.Title -match '(?i)preview|vista previa|preliminar') }

# Lee la tabla de "winget upgrade" sin depender del idioma de Windows
function Get-WingetUpgrades {
    param([string]$Exe)
    $raw = & $Exe upgrade --include-unknown --accept-source-agreements --disable-interactivity 2>$null
    $lines = @($raw | ForEach-Object { ($_ -replace "`r", '') -replace '^.*\x08', '' })
    $hdr = -1
    for ($i = 0; $i -lt $lines.Count - 1; $i++) { if ($lines[$i + 1] -match '^-{10,}') { $hdr = $i; break } }
    if ($hdr -lt 0) { return @() }
    $h = $lines[$hdr]
    $starts = @([regex]::Matches($h, '(?<=^|\s)\S') | ForEach-Object { $_.Index })
    if ($starts.Count -lt 4) { return @() }
    $out = New-Object System.Collections.Generic.List[object]
    for ($i = $hdr + 2; $i -lt $lines.Count; $i++) {
        $l = $lines[$i]
        if ($l.Length -lt $starts[3]) { continue }
        $cut = { param($a, $b) if ($b -and $b -le $l.Length) { $l.Substring($a, $b - $a).Trim() } else { $l.Substring([Math]::Min($a, $l.Length)).Trim() } }
        $name = & $cut $starts[0] $starts[1]
        $id = & $cut $starts[1] $starts[2]
        $cur = & $cut $starts[2] $starts[3]
        $new = & $cut $starts[3] $(if ($starts.Count -gt 4) { $starts[4] } else { $null })
        if ($id -match '^\S+$' -and $id -match '\.' -and $new) {
            $out.Add(@{ nombre = $name; id = $id; actual = $cur; nueva = $new })
        }
    }
    return $out.ToArray()
}

function Get-RLRecent($searcher) {
    $seen=@{}
    try {
        $n=[Math]::Min(150,$searcher.GetTotalHistoryCount())
        if ($n -gt 0) {
            foreach ($event in $searcher.QueryHistory(0,$n)) {
                $key = [string]$event.UpdateIdentity.UpdateID + '/' + $event.UpdateIdentity.RevisionNumber
                if (-not $seen.ContainsKey($key)) {
                    $seen[$key]=($event.Operation -eq 1 -and $event.ResultCode -eq 2 -and $event.Date -gt [DateTime]::UtcNow.AddDays(-2))
                }
            }
        }
    } catch {}
    return $seen
}
function Get-WUSession { return New-Object -ComObject Microsoft.Update.Session }

switch ($p.accion) {
    'buscar' {
        $wu = New-Object System.Collections.Generic.List[object]
        $wuError = ''
        if ($p.windows -ne $false) {
            Send-Progress 10 'Preguntando a Windows Update (puede tardar 1-3 minutos)...' 'Asking Windows Update (may take 1-3 minutes)...'
            try {
                $s = Get-WUSession
                $searcher = $s.CreateUpdateSearcher()
                $res = $searcher.Search('IsInstalled=0 and IsHidden=0')
        $recent = Get-RLRecent $searcher
                $pnp = $null
                foreach ($u in $res.Updates) {
                    # Drivers: a qué aparato corresponden (clase, fabricante y el dispositivo del PC que lo usa)
                    $drv = @{ clase = ''; fabricante = ''; modelo = ''; dispositivo = '' }
                    if ($u.Type -eq 2) {
                        try {
                            $drv.clase = [string]$u.DriverClass; $drv.fabricante = [string]$u.DriverManufacturer; $drv.modelo = [string]$u.DriverModel
                            $hw = [string]$u.DriverHardwareID
                            if ($hw) {
                                if ($null -eq $pnp) { $pnp = @(Get-CimInstance Win32_PnPEntity -Filter "Present = TRUE" -ErrorAction SilentlyContinue | Select-Object Name, HardwareID, CompatibleID) }
                                $m = $pnp | Where-Object { (@($_.HardwareID) + @($_.CompatibleID)) -contains $hw } | Select-Object -First 1
                                if ($m) { $drv.dispositivo = [string]$m.Name }
                            }
                        } catch { }
                    }
                    $cats = @($u.Categories | ForEach-Object { $_.Name })
                    $isDriver = ($u.Type -eq 2)
                    $repeated = $recent[([string]$u.Identity.UpdateID + '/' + $u.Identity.RevisionNumber)]
                    $isUpgrade = ($cats -match 'Upgrades|Actualizaciones de características')
                    $wu.Add(@{
                        id          = $u.Identity.UpdateID
                        titulo      = $(if ($repeated) { 'Ya instalada recientemente · comprueba el reinicio · ' + $u.Title } else { $u.Title })
                        tipo        = $(if ($isDriver) { 'driver' } elseif ($cats -match 'Security|Seguridad|Critical|Crítica') { 'seguridad' } else { 'windows' })
                        revision    = $u.Identity.RevisionNumber
                        opcional    = [bool]($repeated -or $isDriver -or $u.BrowseOnly -or (Test-Preliminar $u))
                        grande      = [bool]$isUpgrade
                        tamano      = [int64]$u.MaxDownloadSize
                        kb          = (@($u.KBArticleIDs) -join ',')
                        reinicio    = ($u.InstallationBehavior.RebootBehavior -ne 0)
                        descripcion = [string]$u.Description
                        driver      = $drv
                    })
                }
            } catch { $wuError = $_.Exception.Message }
        }
        $apps = @(); $wingetOk = $false
        if ($p.apps -ne $false) {
            Send-Progress 70 'Buscando actualizaciones de tus programas...' 'Looking for program updates...'
            $wg = Get-Winget
            if ($wg) { $wingetOk = $true; try { $apps = Get-WingetUpgrades $wg } catch {} }
        }
        Send-Progress 100 'Listo' 'Done'
        Send-Result @{ windows = $wu.ToArray(); apps = @($apps); wingetDisponible = $wingetOk; error = $wuError }
    }
    'instalarWU' {
        $s = Get-WUSession
        $searcher = $s.CreateUpdateSearcher()
        Send-Progress 3 'Preparando actualizaciones...' 'Preparing updates...'
        $res = $searcher.Search('IsInstalled=0 and IsHidden=0')
        $recent = Get-RLRecent $searcher
        $ids = @($p.ids)
        $sel = @()
        foreach ($u in $res.Updates) {
            $cats = @($u.Categories | ForEach-Object { $_.Name })
            if ($p.todos) {
                if ($recent[([string]$u.Identity.UpdateID + '/' + $u.Identity.RevisionNumber)]) { continue }
                if ($u.BrowseOnly -or $u.Type -eq 2) { continue }      # opcionales de Windows: no
                if (($cats -match 'Upgrades|Actualizaciones de características') -or @($u.Categories | Where-Object CategoryID -eq '3689bdc8-b205-4af4-8d4a-a63924c5e9d5').Count) { continue }               # cambio de versión de Windows: solo a mano
                if (Test-Preliminar $u) { continue }
                $sel += $u
            } elseif ($ids -contains $u.Identity.UpdateID) { $sel += $u }
        }
        $results = New-Object System.Collections.Generic.List[object]
        if (-not $p.todos) {
            foreach ($id in $ids) {
                if (-not @($sel | Where-Object { $_.Identity.UpdateID -eq $id }).Count) {
                    $results.Add(@{id=$id;ok=$false;error='Ya no se ofrece esta actualización. Repite la búsqueda.'})
                }
            }
        }
        $reboot = $false
        $n = 0
        foreach ($u in $sel) {
            $n++
            $pct = [int](100 * ($n - 1) / [Math]::Max(1, $sel.Count))
            Send-Progress $pct ("($n/$($sel.Count)) Descargando e instalando: " + $u.Title + ' · Windows Update puede tardar bastante; puedes seguir usando el PC') ("($n/$($sel.Count)) Downloading and installing: " + $u.Title + ' · Windows Update can take a while; you can keep using the PC')
            try {
                if (-not $u.EulaAccepted) { $u.AcceptEula() }
                $coll = New-Object -ComObject Microsoft.Update.UpdateColl
                [void]$coll.Add($u)
                $dl = $s.CreateUpdateDownloader(); $dl.Updates = $coll; $download = $dl.Download()
                if ($download.ResultCode -ne 2 -or -not $u.IsDownloaded) { throw "Descarga no confirmada por Windows Update" }
                $inst = $s.CreateUpdateInstaller(); $inst.Updates = $coll
                $r = $inst.Install()
                if ($r.RebootRequired) { $reboot = $true }
                $results.Add(@{ id = $u.Identity.UpdateID; titulo = $u.Title; ok = ($r.ResultCode -eq 2); parcial = ($r.ResultCode -eq 3); codigo = [int]$r.ResultCode; revision = $u.Identity.RevisionNumber; reinicio = [bool]$r.RebootRequired })
            } catch {
                $results.Add(@{ id = $u.Identity.UpdateID; titulo = $u.Title; ok = $false; error = $_.Exception.Message })
            }
        }
        # Con el nombre de cada una: si algo deja de ir bien después (p. ej. un driver de gráfica), se sabe cuál fue
        Write-RLLog ('Windows Update: ' + $sel.Count + ' procesadas, reinicio=' + $reboot + ': ' + (@($results | ForEach-Object { $_.titulo + $(if ($_.ok) { '' } elseif ($_.parcial) { ' (con errores)' } else { ' (falló)' }) }) -join '; '))
        Send-Progress 100 'Listo' 'Done'
        Send-Result @{ resultados = $results.ToArray(); reinicio = $reboot }
    }
    'instalar' {
        # Asistente "Acabo de formatear": instala programas elegidos con winget, en silencio y uno a uno.
        # Si ya estaba instalado, no lo toca.
        $wg = Get-Winget
        if (-not $wg) { Send-Result @{ ok = $false; sinWinget = $true }; return }
        $common = @('-e', '--silent', '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity')
        $results = New-Object System.Collections.Generic.List[object]
        $items = @($p.items); $n = 0
        foreach ($it in $items) {
            $n++
            $id = [string]$it.id; $src = if ([string]$it.fuente -eq 'msstore') { 'msstore' } else { 'winget' }
            if ($id -notmatch '^[A-Za-z0-9][A-Za-z0-9.\-_]{1,80}$') { continue }   # solo ids válidos
            Send-Progress ([int](100 * ($n - 1) / [Math]::Max(1, $items.Count))) ("($n/$($items.Count)) Instalando " + $it.nombre + '...') ("($n/$($items.Count)) Installing " + $it.nombre + '...')
            $null = & $wg list --id $id -e -s $src --accept-source-agreements --disable-interactivity 2>&1
            if ($LASTEXITCODE -eq 0) { $results.Add(@{ id = $id; ok = $true; yaEstaba = $true }); Send-Log 'ok' ($it.nombre + ' ya estaba instalado') ($it.nombre + ' was already installed'); continue }
            $null = & $wg install --id $id -s $src @common 2>&1
            $code = $LASTEXITCODE
            $ok = ($code -eq 0 -or $code -eq -1978335189 -or $code -eq -1978335135)   # 0x8A15002B / 0x8A150061: ya instalado
            $results.Add(@{ id = $id; ok = $ok; codigo = $code })
            if ($ok) { Send-Log 'ok' ('Instalado: ' + $it.nombre) ('Installed: ' + $it.nombre) } else { Send-Log 'aviso' ('No se pudo instalar ' + $it.nombre + ' (código ' + $code + ')') ('Could not install ' + $it.nombre) }
        }
        Write-RLLog ('Instalar tras formatear: ' + (@($results | Where-Object { $_.ok }).Count) + ' de ' + $items.Count)
        Send-Progress 100 'Listo' 'Done'
        Send-Result @{ ok = $true; resultados = $results.ToArray() }
    }
    'winget' {
        $wg = Get-Winget
        if (-not $wg) { Send-Result @{ ok = $false; mensaje = 'winget no está disponible' }; return }
        $common = @('--silent', '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity')
        $results = New-Object System.Collections.Generic.List[object]
        $ids = @($p.ids)
        if ($p.todos) {
            $omitir = @($p.omitir | ForEach-Object { [string]$_ })
            $ids = @(Get-WingetUpgrades $wg | ForEach-Object { $_.id } | Where-Object { $omitir -notcontains $_ })
        }
        $n = 0
        foreach ($id in $ids) {
            $n++
            Send-Progress ([int](100 * ($n - 1) / [Math]::Max(1, $ids.Count))) ("($n/$($ids.Count)) Actualizando $id...") ("($n/$($ids.Count)) Updating $id...")
            # BIOS y firmware: un corte de luz a mitad puede dejar el PC sin arrancar. Solo con la herramienta del fabricante.
            if ($id -match '^(ElectronicArts\.|EA\.Desktop|EA\.EAapp)' -or $id -match '(^|\.)(bios|uefi|firmware)(\.|$)' -or $id -notmatch '^[a-z0-9][a-z0-9.+_-]+$') {
                $results.Add(@{ id = $id; ok = $false; mensaje = 'Usa el actualizador del fabricante.' }); continue
            }
            $null = & $wg upgrade --id $id -e @common 2>&1
            $results.Add(@{ id = $id; ok = ($LASTEXITCODE -eq 0); codigo = $LASTEXITCODE })
        }
        Write-RLLog ('winget: ' + $ids.Count + ' actualizados: ' + (@($results | ForEach-Object { $_.id + '=' + $(if ($_.ok) { 'ok' } else { 'código ' + $_.codigo }) }) -join ', '))
        Send-Progress 100 'Listo' 'Done'
        Send-Result @{ resultados = $results.ToArray() }
    }
    default { Send-Result @{ ok = $false } }
}
