# Busca restos (carpetas, accesos directos y registro) que deja un programa al desinstalarse.
# Es conservador: solo marca como "seguro" lo que coincide exactamente con el nombre.
# Ojo: PowerShell no distingue mayúsculas ($P y $p serían la misma variable)
param([Alias('P')][string]$EntradaB64)
. "$PSScriptRoot\common.ps1"
$p = Read-Params $EntradaB64

function Get-CleanName {
    param([string]$n)
    $n = $n -replace '\(.*?\)', ''
    $n = $n -replace '\b(x64|x86|64-bit|32-bit|64 bits|32 bits|version|versión|v?\d+(\.\d+)+)\b', ''
    $n = $n -replace '\s+-\s+.*$', ''
    $n = $n -replace '\s{2,}', ' '
    return $n.Trim(" -_.,").Trim()
}

$name = Get-CleanName ([string]$p.nombre)
$publisher = ([string]$p.editor) -replace ',?\s*(Inc|LLC|Ltd|GmbH|S\.?A\.?|Corp(oration)?|Co\.)\.?$', ''
$publisher = $publisher.Trim(" ,.")
$isMicrosoft = $publisher -match '^Microsoft'

$names = @($name, ($name -replace ' ', '')) | Where-Object { $_ -and $_.Length -ge 4 } | Select-Object -Unique
$found = New-Object System.Collections.Generic.List[object]
$seen = @{}

function Add-Found {
    param([string]$Tipo, [string]$Ruta, [string]$Confianza)
    $k = $Ruta.ToLowerInvariant()
    if ($seen.ContainsKey($k)) { return }
    if ($Tipo -notin 'registro', 'valor', 'tarea' -and (Test-ProtectedPath $Ruta)) { return }
    $seen[$k] = $true
    $size = [int64]0
    if ($Tipo -in 'carpeta', 'archivo') { $size = Get-PathSize $Ruta }
    $found.Add([pscustomobject]@{ tipo = $Tipo; ruta = $Ruta; tamano = $size; confianza = $Confianza })
    $que = switch ($Tipo) { 'registro' { 'Entrada del registro' } 'valor' { 'Valor del registro' } 'tarea' { 'Tarea programada' } 'carpeta' { 'Carpeta' } default { 'Archivo' } }
    $what = switch ($Tipo) { 'registro' { 'Registry entry' } 'valor' { 'Registry value' } 'tarea' { 'Scheduled task' } 'carpeta' { 'Folder' } default { 'File' } }
    Send-Log 'hallado' ($que + ' que dejó el programa' + $(if ($Confianza -ne 'alta') { ' (posible, te lo preguntaremos)' } else { '' })) ($what + ' left behind' + $(if ($Confianza -ne 'alta') { ' (possible, we will ask you)' } else { '' })) $Ruta
}

Send-Progress 10 ('Buscando restos de ' + $name + '...') ('Looking for leftovers of ' + $name + '...')

# 1) La carpeta de instalación original
if ($p.carpeta -and (Test-Path -LiteralPath $p.carpeta)) { Add-Found 'carpeta' ([string]$p.carpeta).TrimEnd('\') 'alta' }

# 2) Carpetas típicas
$bases = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:ProgramData, $env:APPDATA, $env:LOCALAPPDATA, "$env:LOCALAPPDATA\Programs", "$env:USERPROFILE\Documents") |
    Where-Object { $_ -and (Test-Path -LiteralPath $_) }

$docs = "$env:USERPROFILE\Documents"
foreach ($b in $bases) {
    Send-Log 'buscar' 'Buscando restos en' 'Looking for leftovers in' $b
    # En Documentos puede haber trabajos del usuario: nunca se quita sin preguntar
    $conf = 'alta'
    if ($b -eq $docs) { $conf = 'media' }
    # Juegos: fuera de su carpeta puede haber partidas guardadas, así que siempre se pregunta
    if ($p.juego) { $conf = 'media' }
    foreach ($n in $names) {
        $c = Join-Path $b $n
        if (Test-Path -LiteralPath $c) { Add-Found 'carpeta' $c $conf }
        if ($publisher -and -not $isMicrosoft -and $publisher.Length -ge 3) {
            $c2 = Join-Path (Join-Path $b $publisher) $n
            if (Test-Path -LiteralPath $c2) { Add-Found 'carpeta' $c2 $conf }
        }
    }
    # Carpeta del editor vacía o que solo contiene restos
    if ($publisher -and -not $isMicrosoft -and $publisher.Length -ge 4) {
        $pubDir = Join-Path $b $publisher
        if (Test-Path -LiteralPath $pubDir) {
            $children = @(Get-ChildItem -LiteralPath $pubDir -Force -ErrorAction SilentlyContinue)
            $others = @($children | Where-Object { $names -notcontains $_.Name })
            if ($others.Count -eq 0) { Add-Found 'carpeta' $pubDir 'media' }
        }
    }
}

Send-Progress 45 'Revisando accesos directos...' 'Checking shortcuts...'

# 3) Accesos directos rotos o con el nombre del programa
$shell = New-Object -ComObject WScript.Shell
$lnkDirs = @("$env:ProgramData\Microsoft\Windows\Start Menu\Programs", "$env:APPDATA\Microsoft\Windows\Start Menu\Programs", "$env:PUBLIC\Desktop", [Environment]::GetFolderPath('Desktop'))
foreach ($d in $lnkDirs) {
    if (-not $d -or -not (Test-Path -LiteralPath $d)) { continue }
    Send-Log 'buscar' 'Buscando accesos directos en' 'Looking for shortcuts in' $d
    foreach ($n in $names) {
        $sub = Join-Path $d $n
        if (Test-Path -LiteralPath $sub) { Add-Found 'carpeta' $sub 'alta' }
    }
    Get-ChildItem -LiteralPath $d -Filter *.lnk -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object {
        try {
            $t = $shell.CreateShortcut($_.FullName).TargetPath
            $matchName = $false
            foreach ($n in $names) { if ($_.BaseName -like "*$n*") { $matchName = $true } }
            $brokenTarget = ($t -and -not (Test-Path -LiteralPath $t))
            $inFolder = ($p.carpeta -and $t -and $t.ToLowerInvariant().StartsWith(([string]$p.carpeta).ToLowerInvariant()))
            if ($brokenTarget -and ($matchName -or $inFolder)) { Add-Found 'archivo' $_.FullName 'alta' }
        } catch {}
    }
}

Send-Progress 70 'Revisando el registro...' 'Checking the registry...'

# 4) Registro
$regBases = @('HKCU:\Software', 'HKLM:\SOFTWARE', 'HKLM:\SOFTWARE\WOW6432Node')
foreach ($rb in $regBases) {
    Send-Log 'buscar' 'Revisando el registro de Windows en' 'Checking the Windows registry in' (Convert-Path $rb)
    foreach ($n in $names) {
        $k1 = Join-Path $rb $n
        if (Test-Path $k1) { Add-Found 'registro' (Convert-Path $k1) 'alta' }
        if ($publisher -and -not $isMicrosoft -and $publisher.Length -ge 3) {
            $k2 = Join-Path (Join-Path $rb $publisher) $n
            if (Test-Path $k2) { Add-Found 'registro' (Convert-Path $k2) 'alta' }
        }
    }
}
# 5) Rastros escondidos que apuntan al programa: arranque automático, "App Paths", asociaciones,
# tareas programadas, servicios y reglas del firewall. Solo se marcan si apuntan a su carpeta
# o a un archivo suyo que ya no existe; nunca algo que siga funcionando para otro programa.
$carpeta = ([string]$p.carpeta).Trim('"').TrimEnd('\')
function Get-Exe([string]$cmd) {
    if (-not $cmd) { return '' }
    $cmd = [Environment]::ExpandEnvironmentVariables($cmd.Trim())
    if ($cmd.StartsWith('"')) { $f = $cmd.IndexOf('"', 1); if ($f -gt 1) { return $cmd.Substring(1, $f - 1) } }
    if ($cmd -match '^(.+?\.(exe|bat|cmd|com|dll|lnk))(\s|,|$)') { return $Matches[1] }
    return ($cmd -split '\s+')[0]
}
function Get-Pista([string]$cmd, [string]$etiqueta) {
    $exe = Get-Exe $cmd
    if (-not $exe -or $exe -notmatch '^[a-z]:\\') { return $null }
    $falta = -not (Test-Path -LiteralPath $exe)
    $suya = $carpeta.Length -gt 5 -and $exe.ToLowerInvariant().StartsWith($carpeta.ToLowerInvariant() + '\')
    $nombre = $false; foreach ($n in $names) { if ($etiqueta -like "*$n*" -or (Split-Path -Leaf $exe) -like "*$n*") { $nombre = $true } }
    if ($falta -and ($suya -or $nombre)) { return 'alta' }
    return $null
}
Send-Progress 80 'Buscando rastros escondidos (arranque, tareas, asociaciones...)' 'Looking for hidden traces (startup, tasks, file associations...)'
Send-Log 'buscar' 'Revisando lo que arranca con Windows' 'Checking what starts with Windows'
foreach ($rk in 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\RunOnce', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run') {
    $it = Get-Item -LiteralPath $rk -ErrorAction SilentlyContinue
    if (-not $it) { continue }
    foreach ($vn in $it.GetValueNames()) { if ($vn -and (Get-Pista ([string]$it.GetValue($vn)) $vn)) { Add-Found 'valor' ((Convert-Path $rk) + '|' + $vn) 'alta' } }
}
Send-Log 'buscar' 'Revisando accesos de programas y asociaciones de archivos' 'Checking app paths and file associations'
foreach ($ap in 'HKCU:\Software\Microsoft\Windows\CurrentVersion\App Paths', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths', 'HKCU:\Software\Classes\Applications') {
    Get-ChildItem -LiteralPath $ap -ErrorAction SilentlyContinue | ForEach-Object {
        $cmd = if ($ap -like '*Applications') { [string](Get-ItemProperty -LiteralPath (Join-Path $_.PSPath 'shell\open\command') -ErrorAction SilentlyContinue).'(default)' } else { [string]$_.GetValue('') }
        if (Get-Pista $cmd $_.PSChildName) { Add-Found 'registro' $_.Name 'alta' }
    }
}
Send-Log 'buscar' 'Revisando tareas programadas' 'Checking scheduled tasks'
try {
    Get-ScheduledTask -ErrorAction Stop | Where-Object { $_.TaskPath -notlike '\Microsoft\*' } | ForEach-Object {
        foreach ($a in @($_.Actions)) { if ($a.Execute -and (Get-Pista ([string]$a.Execute) $_.TaskName)) { Add-Found 'tarea' ($_.TaskPath + $_.TaskName) 'alta'; break } }
    }
} catch {}
if ($carpeta.Length -gt 5) {
    Send-Log 'buscar' 'Revisando servicios y reglas del firewall' 'Checking services and firewall rules'
    Get-ChildItem -LiteralPath 'HKLM:\SYSTEM\CurrentControlSet\Services' -ErrorAction SilentlyContinue | ForEach-Object {
        $img = [string]$_.GetValue('ImagePath', '', 'DoNotExpandEnvironmentNames')
        $exe = Get-Exe $img
        if ($exe -and $exe.ToLowerInvariant().StartsWith($carpeta.ToLowerInvariant() + '\') -and -not (Test-Path -LiteralPath $exe)) { Add-Found 'registro' $_.Name 'media' }
    }
    $fw = 'HKLM:\SYSTEM\CurrentControlSet\Services\SharedAccess\Parameters\FirewallPolicy\FirewallRules'
    $it = Get-Item -LiteralPath $fw -ErrorAction SilentlyContinue
    if ($it) { foreach ($vn in $it.GetValueNames()) {
        if ([string]$it.GetValue($vn) -match '\|App=([^|]+)\|') {
            $exe = [Environment]::ExpandEnvironmentVariables($Matches[1])
            if ($exe.ToLowerInvariant().StartsWith($carpeta.ToLowerInvariant() + '\') -and -not (Test-Path -LiteralPath $exe)) { Add-Found 'valor' ((Convert-Path $fw) + '|' + $vn) 'alta' }
        } } }
}
# Clave del editor en el registro que se quedó vacía (sin valores ni más subclaves que las ya encontradas)
if ($publisher -and -not $isMicrosoft -and $publisher.Length -ge 4) {
    $pk = Join-Path 'HKCU:\Software' $publisher
    $pi = Get-Item -LiteralPath $pk -ErrorAction SilentlyContinue
    if ($pi -and $pi.ValueCount -eq 0 -and @($pi.GetSubKeyNames() | Where-Object { $names -notcontains $_ }).Count -eq 0) { Add-Found 'registro' $pi.Name 'media' }
}

# Entrada de desinstalación huérfana
if ($p.clave -and (Test-Path -LiteralPath ('Registry::' + $p.clave))) { Add-Found 'registro' ([string]$p.clave) 'alta' }

$nReg = @($found | Where-Object { $_.tipo -in 'registro', 'valor' }).Count
if ($found.Count -eq 0) { Send-Log 'ok' 'No quedó nada: ni carpetas ni registro' 'Nothing left: no folders, no registry' }
elseif ($nReg -eq 0) { Send-Log 'ok' ('El registro quedó limpio. Restos en disco: ' + $found.Count) ('Registry is clean. Leftovers on disk: ' + $found.Count) }
else { Send-Log 'aviso' ('Quedaron ' + $nReg + ' entrada(s) en el registro y ' + ($found.Count - $nReg) + ' resto(s) en disco') ($nReg.ToString() + ' registry entries and ' + ($found.Count - $nReg) + ' leftovers on disk remained') }
Send-Progress 100 'Listo' 'Done'
Send-Result @{ nombre = $name; restos = $found.ToArray() }
