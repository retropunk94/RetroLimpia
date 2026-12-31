# Puntos de restauración de Windows: la red de seguridad antes de cualquier cambio.
# Acciones: crear, listar, abrir
# Ojo: PowerShell no distingue mayúsculas ($P y $p serían la misma variable)
param([Alias('P')][string]$EntradaB64)
. "$PSScriptRoot\common.ps1"
$p = Read-Params $EntradaB64

switch ($p.accion) {
    'crear' {
        Send-Progress 10 'Creando un punto de restauración (tu copia de seguridad)...' 'Creating a restore point (your safety net)...'
        $ok = $false; $msg = ''
        $admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
        if (-not $admin) {
            # Sin permisos Windows siempre responde "Acceso denegado": no se intenta.
            $msg = 'sin-admin'
        } else {
            try {
                # Windows solo permite 1 punto cada 24 h por defecto; lo permitimos siempre
                $k = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore'
                New-ItemProperty -Path $k -Name 'SystemRestorePointCreationFrequency' -Value 0 -PropertyType DWord -Force | Out-Null
                try { Enable-ComputerRestore -Drive ($env:SystemDrive + '\') -ErrorAction Stop } catch {}
                $desc = 'RetroLimpia - ' + ([string]$p.motivo)
                if ($desc.Length -gt 60) { $desc = $desc.Substring(0, 60) }
                # Windows a veces tarda muchísimo (servicio de instantáneas ocupado): se espera como mucho 3 minutos
                $job = Start-Job -ScriptBlock { param($d) Checkpoint-Computer -Description $d -RestorePointType 'MODIFY_SETTINGS' -ErrorAction Stop } -ArgumentList $desc
                if (Wait-Job $job -Timeout 180) {
                    Receive-Job $job -ErrorAction Stop | Out-Null
                    $ok = $true
                } else {
                    $msg = 'tiempo'
                }
                Remove-Job $job -Force -ErrorAction SilentlyContinue
            } catch { $msg = $_.Exception.Message }
        }
        Write-RLLog ('Punto de restauración: ' + $ok + ' ' + $msg)
        Send-Progress 100 'Listo' 'Done'
        Send-Result @{ ok = $ok; mensaje = $msg }
    }
    'listar' {
        $list = @()
        try {
            $list = @(Get-ComputerRestorePoint -ErrorAction Stop | ForEach-Object {
                @{ numero = $_.SequenceNumber; descripcion = $_.Description; fecha = (Format-WmiDate $_.CreationTime) }
            })
        } catch {}
        Send-Result @{ puntos = $list }
    }
    'abrir' {
        Start-Process -FilePath "$env:windir\System32\rstrui.exe"
        Send-Result @{ ok = $true }
    }
    default { Send-Result @{ ok = $false } }
}
