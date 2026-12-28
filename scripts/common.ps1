# RetroLimpia - funciones comunes para todos los scripts.
# Compatible con Windows PowerShell 5.1 (el que viene con Windows 10/11).

$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false } catch {}

# Datos de RetroLimpia por usuario: la versión 6 funciona sin permisos de administrador y Windows
# no le deja modificar lo que la 4 guardó en ProgramData (registro, Modo Juego, cuarentena...).
# Lo antiguo se sigue leyendo desde $RLLegacy y se trae aquí al usarlo.
$Global:RLBase = Join-Path $env:LOCALAPPDATA 'RetroLimpia5\datos'
$Global:RLLegacy = Join-Path $env:ProgramData 'RetroLimpia'

function Send-Progress {
    param([int]$Pct, [string]$Es, [string]$En = '')
    if (-not $En) { $En = $Es }
    $line = '@@PROGRESS ' + (@{ pct = $Pct; msg = $Es; en = $En } | ConvertTo-Json -Compress)
    [Console]::Out.WriteLine($line)
    [Console]::Out.Flush()
}

# Registro en vivo para la ventana de seguimiento: qué se hace y dónde
# Tipos: paso, info, buscar, hallado, ok, aviso, error
function Send-Log {
    param([string]$Tipo, [string]$Es, [string]$En = '', [string]$Ruta = '')
    if (-not $En) { $En = $Es }
    $line = '@@LOG ' + (@{ tipo = $Tipo; msg = $Es; en = $En; ruta = $Ruta } | ConvertTo-Json -Compress)
    [Console]::Out.WriteLine($line)
    [Console]::Out.Flush()
}

function Send-Result {
    param($Obj)
    $json = ConvertTo-Json -InputObject $Obj -Depth 8 -Compress
    [Console]::Out.WriteLine('@@RESULT ' + $json)
    [Console]::Out.Flush()
}

function Read-Params {
    param([string]$B64)
    if (-not $B64) { return [pscustomobject]@{} }
    $json = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($B64))
    if (-not $json -or $json -eq '{}') { return [pscustomobject]@{} }
    return ($json | ConvertFrom-Json)
}

function Get-RLFolder {
    param([string]$Sub)
    $p = Join-Path $Global:RLBase $Sub
    if (-not (Test-Path -LiteralPath $p)) { New-Item -ItemType Directory -Path $p -Force | Out-Null }
    return $p
}

# Archivo de datos por usuario. Si solo existe la copia antigua de ProgramData, se copia aquí la primera vez.
# Si Windows no deja borrar la antigua, se apunta su fecha para no volver a tomarla como vigente.
function Get-RLFile {
    param([string]$Name)
    $file = Join-Path $Global:RLBase $Name
    $old = Join-Path $Global:RLLegacy $Name
    if ([IO.File]::Exists($file) -or -not [IO.File]::Exists($old)) { return $file }
    $mark = $file + '.antiguo'
    $stamp = [string]([IO.File]::GetLastWriteTimeUtc($old).ToFileTimeUtc())
    if ([IO.File]::Exists($mark) -and ([IO.File]::ReadAllText($mark).Trim() -eq $stamp)) { return $file }
    try {
        [IO.Directory]::CreateDirectory($Global:RLBase) | Out-Null
        [IO.File]::Copy($old, $file, $false)
        try { [IO.File]::Delete($old) } catch {}
        if ([IO.File]::Exists($old)) { [IO.File]::WriteAllText($mark, $stamp) }
    } catch {}
    return $file
}

# Carpetas antiguas de la versión 4 que aún contienen algo (para leer lotes de cuarentena o copias de drivers)
function Get-RLLegacyFolder {
    param([string]$Sub)
    $p = Join-Path $Global:RLLegacy $Sub
    if (Test-Path -LiteralPath $p) { return $p }
    return $null
}

function Write-RLLog {
    param([string]$Msg)
    try {
        $f = Join-Path (Get-RLFolder 'logs') ('{0:yyyy-MM}.log' -f (Get-Date))
        Add-Content -LiteralPath $f -Value ('[{0:yyyy-MM-dd HH:mm:ss}] {1}' -f (Get-Date), $Msg) -Encoding UTF8 -ErrorAction SilentlyContinue
    } catch {}
}

function Get-PathSize {
    param([string]$Path)
    if (-not $Path -or -not (Test-Path -LiteralPath $Path)) { return [int64]0 }
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    if (-not $item) { return [int64]0 }
    if (-not $item.PSIsContainer) { return [int64]$item.Length }
    $sum = (Get-ChildItem -LiteralPath $Path -Recurse -Force -File -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    if ($sum) { return [int64]$sum } else { return [int64]0 }
}

# Rutas que RetroLimpia NUNCA toca, pase lo que pase.
function Test-ProtectedPath {
    param([string]$Path)
    if (-not $Path) { return $true }
    $p = $Path.TrimEnd('\').ToLowerInvariant()
    $blocked = @(
        $env:SystemDrive, $env:windir, "$env:windir\System32", "$env:windir\SysWOW64",
        $env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:ProgramData, $env:APPDATA, $env:LOCALAPPDATA,
        "$env:LOCALAPPDATA\Programs", $env:USERPROFILE, "$env:USERPROFILE\Documents", "$env:USERPROFILE\Desktop",
        "$env:ProgramFiles\Common Files", "${env:ProgramFiles(x86)}\Common Files",
        "$env:ProgramFiles\WindowsApps", "$env:ProgramData\Microsoft", "$env:APPDATA\Microsoft", "$env:LOCALAPPDATA\Microsoft",
        "$env:ProgramFiles\Microsoft", "${env:ProgramFiles(x86)}\Microsoft", "$env:ProgramData\Microsoft\Windows\Start Menu\Programs",
        "$env:APPDATA\Microsoft\Windows\Start Menu\Programs", $Global:RLBase, $Global:RLLegacy
    ) | Where-Object { $_ } | ForEach-Object { $_.TrimEnd('\').ToLowerInvariant() }
    if ($blocked -contains $p) { return $true }
    if ($p.StartsWith(($env:windir).ToLowerInvariant())) { return $true }
    if ($p.StartsWith($Global:RLBase.ToLowerInvariant()) -or $p.StartsWith($Global:RLLegacy.ToLowerInvariant())) { return $true }
    if ($p -match '\\(windows defender|windows nt|windowsapps|windows kits|dotnet|microsoft\.net|common files)(\\|$)') { return $true }
    return $false
}

function Format-WmiDate {
    param($d)
    if (-not $d) { return '' }
    try {
        if ($d -is [datetime]) { return $d.ToString('yyyy-MM-dd') }
        return ([Management.ManagementDateTimeConverter]::ToDateTime([string]$d)).ToString('yyyy-MM-dd')
    } catch { return '' }
}
