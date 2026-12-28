# Cuarentena: en vez de borrar, RetroLimpia mueve los restos aquí durante unos días.
# Si algo deja de funcionar, se pueden restaurar con un clic. Después se borran solos.
# Acciones: mover, listar, restaurar, purgar
# Ojo: PowerShell no distingue mayúsculas ($P y $p serían la misma variable)
param([Alias('P')][string]$EntradaB64)
. "$PSScriptRoot\common.ps1"
$p = Read-Params $EntradaB64
$root = Get-RLFolder 'Cuarentena'
# Lotes guardados por la versión 4 (ProgramData): se siguen listando y restaurando desde ahí
$roots = @($root) + @(Get-RLLegacyFolder 'Cuarentena' | Where-Object { $_ })

function Move-Safe {
    param([string]$From, [string]$To)
    if (Test-Path -LiteralPath $To) { return $false }
    $parent = Split-Path -Parent $To
    if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
    try { Move-Item -LiteralPath $From -Destination $To -Force -ErrorAction Stop; return $true }
    catch {
        # Entre discos distintos Move-Item falla con carpetas: copiar y luego borrar
        try {
            Copy-Item -LiteralPath $From -Destination $To -Recurse -Force -ErrorAction Stop
            Remove-Item -LiteralPath $From -Recurse -Force -ErrorAction Stop
            return $true
        } catch { return $false }
    }
}

switch ($p.accion) {
    'mover' {
        $id = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + (Get-Random -Maximum 9999)
        $dir = Join-Path $root $id
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
        $saved = New-Object System.Collections.Generic.List[object]
        $failed = New-Object System.Collections.Generic.List[object]
        $items = @($p.items)
        $i = 0
        foreach ($it in $items) {
            $i++
            Send-Progress ([int](100 * $i / [Math]::Max(1, $items.Count))) ('Guardando en cuarentena: ' + $it.ruta) ('Quarantining: ' + $it.ruta)
            $dest = Join-Path $dir ('{0:D3}' -f $i)
            if ($it.tipo -eq 'valor') {
                # Un solo valor del registro (p. ej. un programa que arrancaba solo): se guarda tal cual en JSON
                $k, $n = ([string]$it.ruta) -split '\|', 2
                try {
                    $item = Get-Item -LiteralPath ('Registry::' + $k) -ErrorAction Stop
                    $kind = [string]$item.GetValueKind($n)
                    $raw = $item.GetValue($n, $null, 'DoNotExpandEnvironmentNames')
                    $data = if ($raw -is [byte[]]) { [Convert]::ToBase64String($raw) } else { $raw }
                    [IO.File]::WriteAllText($dest + '.json', (@{ clave = $k; nombre = $n; tipo = $kind; dato = $data } | ConvertTo-Json -Depth 4))
                    Remove-ItemProperty -LiteralPath ('Registry::' + $k) -Name $n -ErrorAction Stop
                    $saved.Add(@{ tipo = 'valor'; origen = $it.ruta; guardado = $dest + '.json'; tamano = 0 })
                    Send-Log 'ok' 'Valor del registro copiado a la cuarentena y borrado' 'Registry value backed up to quarantine and removed' $it.ruta
                } catch { $failed.Add(@{ ruta = $it.ruta; error = $_.Exception.Message }) }
            } elseif ($it.tipo -eq 'tarea') {
                # Tarea programada: se exporta su XML y se quita
                $tp = ([string]$it.ruta).Substring(0, ([string]$it.ruta).LastIndexOf('\') + 1); $tn = Split-Path -Leaf ([string]$it.ruta)
                try {
                    [IO.File]::WriteAllText($dest + '.xml', (Export-ScheduledTask -TaskPath $tp -TaskName $tn -ErrorAction Stop))
                    Unregister-ScheduledTask -TaskPath $tp -TaskName $tn -Confirm:$false -ErrorAction Stop
                    $saved.Add(@{ tipo = 'tarea'; origen = $it.ruta; guardado = $dest + '.xml'; tamano = 0 })
                    Send-Log 'ok' 'Tarea programada guardada en la cuarentena y quitada' 'Scheduled task saved to quarantine and removed' $it.ruta
                } catch { $failed.Add(@{ ruta = $it.ruta; error = $_.Exception.Message }) }
            } elseif ($it.tipo -eq 'registro') {
                $regFile = $dest + '.reg'
                $null = & reg.exe export $it.ruta $regFile /y 2>&1
                if ((Test-Path -LiteralPath $regFile)) {
                    try {
                        Remove-Item -LiteralPath ('Registry::' + $it.ruta) -Recurse -Force -ErrorAction Stop
                        $saved.Add(@{ tipo = 'registro'; origen = $it.ruta; guardado = $regFile; tamano = 0 })
                        Send-Log 'ok' 'Entrada del registro copiada a la cuarentena y borrada' 'Registry entry backed up to quarantine and removed' $it.ruta
                    } catch { $failed.Add(@{ ruta = $it.ruta; error = $_.Exception.Message }) }
                } else { $failed.Add(@{ ruta = $it.ruta; error = 'No se pudo respaldar la clave' }) }
            } else {
                if (Test-ProtectedPath $it.ruta) { $failed.Add(@{ ruta = $it.ruta; error = 'Ruta protegida' }); continue }
                $size = Get-PathSize $it.ruta
                $target = Join-Path $dest (Split-Path -Leaf $it.ruta)
                if (Move-Safe $it.ruta $target) {
                    $saved.Add(@{ tipo = $it.tipo; origen = $it.ruta; guardado = $target; tamano = $size })
                    $tam = $(if ($size -ge 1MB) { [string][math]::Round($size / 1MB, 1) + ' MB' } else { [string][math]::Max(1, [math]::Round($size / 1KB)) + ' KB' })
                    Send-Log 'ok' ('Movido a la cuarentena (' + $tam + ')') ('Moved to quarantine (' + $tam + ')') $it.ruta
                } else { $failed.Add(@{ ruta = $it.ruta; error = 'En uso o sin permiso' }); Send-Log 'error' 'No se pudo mover (en uso o sin permiso)' 'Could not move (in use or no permission)' $it.ruta }
            }
        }
        Send-Log 'info' 'Todo lo quitado está guardado aquí unos días por si quieres restaurarlo' 'Everything removed is kept here for a few days in case you want to restore it' $dir
        $manifest = @{ id = $id; fecha = (Get-Date).ToString('o'); motivo = [string]$p.motivo; items = $saved.ToArray() }
        $manifest | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $dir 'manifest.json') -Encoding UTF8
        Write-RLLog ('Cuarentena ' + $id + ': ' + $saved.Count + ' guardados, ' + $failed.Count + ' fallidos')
        $bytes = [int64]0; foreach ($x in $saved) { $bytes += [int64]$x.tamano }
        Send-Result @{ id = $id; carpeta = $dir; guardados = $saved.Count; fallidos = $failed.ToArray(); bytes = $bytes }
    }
    'listar' {
        $list = New-Object System.Collections.Generic.List[object]
        Get-ChildItem -LiteralPath $roots -Directory -ErrorAction SilentlyContinue | ForEach-Object {
            $mf = Join-Path $_.FullName 'manifest.json'
            if (Test-Path -LiteralPath $mf) {
                try {
                    $m = Get-Content -LiteralPath $mf -Raw -Encoding UTF8 | ConvertFrom-Json
                    $bytes = ($m.items | Measure-Object -Property tamano -Sum).Sum
                    $list.Add(@{ id = $m.id; fecha = $m.fecha; motivo = $m.motivo; cantidad = @($m.items).Count; bytes = [int64]$bytes; items = @($m.items) })
                } catch {}
            }
        }
        Send-Result @{ lotes = @($list | Sort-Object { $_.fecha } -Descending) }
    }
    'restaurar' {
        $lote = [IO.Path]::GetFileName([string]$p.id)
        $dir = @($roots | ForEach-Object { Join-Path $_ $lote } | Where-Object { Test-Path -LiteralPath (Join-Path $_ 'manifest.json') } | Select-Object -First 1)[0]
        if (-not $dir) { $dir = Join-Path $root $lote }
        $mf = Join-Path $dir 'manifest.json'
        if (-not (Test-Path -LiteralPath $mf)) { Send-Result @{ ok = $false; mensaje = 'No existe' }; return }
        $m = Get-Content -LiteralPath $mf -Raw -Encoding UTF8 | ConvertFrom-Json
        $ok = 0; $bad = 0
        $pending=New-Object System.Collections.Generic.List[object]
        foreach ($it in @($m.items)) {
            $pending.Add($it)
            $savedPath=[IO.Path]::GetFullPath([string]$it.guardado)
            $source=Get-Item -LiteralPath $savedPath -Force -ErrorAction SilentlyContinue
            if (-not $source -or ($source.Attributes -band [IO.FileAttributes]::ReparsePoint)) { $bad++; continue }
            $ext = @{ registro = 'reg'; valor = 'json'; tarea = 'xml' }[[string]$it.tipo]
            if ($ext) {
                if ((Split-Path -Parent $savedPath) -ne $dir -or (Split-Path -Leaf $savedPath) -notmatch ('^\d{3,}\.' + $ext + '$')) { $bad++; continue }
            } else {
                $slot=Split-Path -Parent $savedPath
                if ((Split-Path -Parent $slot) -ne $dir -or (Split-Path -Leaf $slot) -notmatch '^\d{3,}$' -or (Split-Path -Leaf $savedPath) -ne (Split-Path -Leaf $it.origen)) { $bad++; continue }
            }
            if ($it.tipo -eq 'valor') {
                try {
                    $v = Get-Content -LiteralPath $savedPath -Raw -Encoding UTF8 | ConvertFrom-Json
                    $rk = 'Registry::' + $v.clave
                    if ($null -ne (Get-Item -LiteralPath $rk -ErrorAction SilentlyContinue | ForEach-Object { $_.GetValue($v.nombre) })) { $bad++; continue }
                    if (-not (Test-Path -LiteralPath $rk)) { New-Item -Path $rk -Force -ErrorAction Stop | Out-Null }
                    $dato = switch ($v.tipo) { 'Binary' { [Convert]::FromBase64String([string]$v.dato) } 'MultiString' { [string[]]@($v.dato) } 'DWord' { [int]$v.dato } 'QWord' { [long]$v.dato } default { [string]$v.dato } }
                    New-ItemProperty -LiteralPath $rk -Name $v.nombre -PropertyType $v.tipo -Value $dato -Force -ErrorAction Stop | Out-Null
                    $ok++; [void]$pending.Remove($it)
                } catch { $bad++ }
            } elseif ($it.tipo -eq 'tarea') {
                $tp = ([string]$it.origen).Substring(0, ([string]$it.origen).LastIndexOf('\') + 1); $tn = Split-Path -Leaf ([string]$it.origen)
                try { Register-ScheduledTask -Xml (Get-Content -LiteralPath $savedPath -Raw) -TaskPath $tp -TaskName $tn -ErrorAction Stop | Out-Null; $ok++; [void]$pending.Remove($it) } catch { $bad++ }
            } elseif ($it.tipo -eq 'registro') {
                if (Test-Path -LiteralPath ('Registry::' + $it.origen)) { $bad++; continue }
                $null = & reg.exe import $it.guardado 2>&1
                if ($LASTEXITCODE -eq 0) { $ok++; [void]$pending.Remove($it) } else { $bad++ }
            } else {
                if (-not (Test-ProtectedPath $it.origen) -and (Move-Safe $it.guardado $it.origen)) { $ok++; [void]$pending.Remove($it) } else { $bad++ }
            }
        }
        if ($bad -gt 0 -and $ok -gt 0) {
            $m.items=$pending.ToArray()
            $m | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $mf -Encoding UTF8
        }
        if ($bad -eq 0) { Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue }
        Write-RLLog ('Restaurado lote ' + $m.id + ': ' + $ok + ' ok, ' + $bad + ' fallidos')
        Send-Result @{ ok = ($bad -eq 0); restaurados = $ok; fallidos = $bad }
    }
    'purgar' {
        $days = 7
        if ($p.dias) { $days = [int]$p.dias }
        $limit = (Get-Date).AddDays(-$days)
        $n = 0
        Get-ChildItem -LiteralPath $roots -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^\d{8}-\d{6}-\d{1,4}$' -and $_.CreationTime -lt $limit -and -not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -and (Test-Path -LiteralPath (Join-Path $_.FullName 'manifest.json')) } | ForEach-Object {
            Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue; if (-not (Test-Path -LiteralPath $_.FullName)) { $n++ }
        }
        Send-Result @{ purgados = $n }
    }
    default { Send-Result @{ ok = $false; mensaje = 'Acción desconocida' } }
}
