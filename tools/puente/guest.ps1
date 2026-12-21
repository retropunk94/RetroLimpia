$ErrorActionPreference='Stop'
if($env:COMPUTERNAME -ne 'RLVM51' -or !(Test-Path C:\Lab\scripts\cuarentena.ps1)){throw 'VM only'}
$port=New-Object System.IO.Ports.SerialPort COM1,115200,None,8,one
$port.Open()
function Report($s){$port.WriteLine("$(Get-Date -Format HH:mm:ss) $s")}
$base="$env:LOCALAPPDATA\RetroLimpia5"
$app="$env:LOCALAPPDATA\RetroLimpia 5\retrolimpia-next.exe"
$old="$env:APPDATA\RetroLimpia"
$dir='C:\Program Files\RetroLimpia'
$exe="$dir\RetroLimpia.exe"
$key='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\RetroLimpia 5'
$reg='HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\937de2a7-1be0-502c-a12d-660d812639ab'
function RunLab($file,$arguments){
 $p=Start-Process -FilePath $file -ArgumentList $arguments -PassThru
 $h=$p.Handle
 if(!$p.WaitForExit(150000)){throw "Timeout $file"}
 return $p.ExitCode
}
try{
 Report "BOOT $([Environment]::OSVersion) x64=$([Environment]::Is64BitOperatingSystem)"
 if(!([Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'setup needs admin'}
 if((Test-Path $app) -or (Test-Path $reg)){throw 'dirty VM'}
 $profile=Join-Path $env:LOCALAPPDATA 'com.retropunk94.retrolimpia5'
 if(Test-Path -LiteralPath $profile){
  Rename-Item -LiteralPath $profile -NewName 'rl-lab-prior-webview'
  Report 'Isolated prior WebView2 test profile'
 }
 $code=RunLab D:\old.exe '/S'
 Report "original installer exit=$code"
 if(![Environment]::Is64BitOperatingSystem){
  if(Test-Path $exe){throw 'unexpected old x86'}
  Report '4.0.15 unavailable x86'
  $code=RunLab D:\RetroLimpia-Instalador-4.0.16.exe '/S --updated'
  if($code -ne 1633){throw "guard $code"}
  Report 'PASS incompatible bridge declined'
  if((RunLab D:\setup.exe '/S') -ne 0){throw 'setup'}
  if((RunLab $app '--autoprueba') -ne 0){throw 'smoke'}
  $sm=Get-Content "$base\autoprueba.json" -Raw|ConvertFrom-Json
  if(!$sm.ok -or $sm.version -ne '6.0.3'){throw 'checks'}
  Report "PASS direct 6.0.3 checks=$($sm.checks.Count)"
 }else{
  $meta=Get-ItemProperty $reg
  Report "Installed $($meta.DisplayVersion) $($meta.DisplayIcon)"
  if($meta.DisplayVersion -ne '4.0.15' -or !(Test-Path $exe)){throw 'wrong old'}
  $oldHash=(Get-FileHash $exe).Hash
  New-Item -ItemType Directory -Force $old|Out-Null
  $pref=[ordered]@{idioma='en';modoExperto=$true;restosAutomaticos=$false;puntoRestauracion=$false;diasCuarentena=19;inicioWindows=$true;frecuenciaDias=11;procesosAviso=$true;notificaciones=$false;tourVisto=$true;confianzaVista=$true;mascotaPresentada=$true;modoLigero='on';mascota='tranquila';misJuegos=@(@{nombre='Sample';ruta='C:\Windows\System32\notepad.exe'});juegoAuto=$true;juegoIntensidad='equilibrado';juegoCerrar=@('Sample');juegoReabrir=$false;juegoPartidas=34;formateoPasos=@{test=$true};sonidoAvisos=$false;wgSolos=@{app=$true};wgOk=@{test='1.2'};wgNoAplica=@{other=$true};recordatoriosPreguntado=$true;ultimaVersion='4.0.15';ultimaRevision=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()}
  if(Test-Path D:\spanish.txt){
    $pref.idioma='es'
    $pref.inicioWindows=$false
    $pref.juegoAuto=$false
    $pref.diasCuarentena=23
    $pref.bandejaAvisada=$true
    $pref.ultimoResumen='anterior'
    Report 'PROFILE es startup off'
  }
  [IO.File]::WriteAllText("$old\ajustes.json",($pref|ConvertTo-Json -Depth 6))
  if(Test-Path D:\github.txt){
    $yaml="$dir\resources\app-update.yml"
    $cfg=[IO.File]::ReadAllText($yaml)
    if($cfg -notmatch '(?m)^provider: github\s*$' -or $cfg -notmatch '(?m)^owner: retropunk94\s*$' -or $cfg -notmatch '(?m)^repo: RetroLimpia\s*$'){throw 'unexpected original provider'}
    $repo=[IO.File]::ReadAllText('D:\github.txt')
    if($repo -ceq 'rl6-update-lab-4015'){
      $lab=$cfg -replace '(?im)^repo: RetroLimpia\r?$', 'repo: rl6-update-lab-4015'
      [IO.File]::WriteAllText($yaml,$lab)
    }elseif($repo -ceq 'RetroLimpia'){
      Report "Original provider untouched SHA256=$((Get-FileHash $yaml).Hash)"
    }else{throw 'unexpected repo'}
    Report "GITHUB provider github owner retropunk94 repo $repo"
    [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
    $connected=$false
    for($try=0;$try -lt 8;$try++){
      try {
        $res=Invoke-WebRequest -UseBasicParsing -TimeoutSec 12 -Uri "https://github.com/retropunk94/$repo/releases.atom"
        if($res.Content -match 'releases/tag/v6.0.3'){ $connected=$true;break }
      }catch{Report "Feed check $($_.Exception.Message)"}
      Start-Sleep 5
    }
    if(!$connected){throw 'GitHub feed not ready'}
    Report 'PASS GitHub releases.atom v6.0.3'
  }else{
  [IO.File]::WriteAllLines("$dir\resources\app-update.yml",@('provider: generic','url: http://127.0.0.1:18401/','updaterCacheDirName: retrolimpia-updater'))
  $server=Start-Job {
   $http=New-Object Net.HttpListener
   $http.Prefixes.Add('http://127.0.0.1:18401/')
   $http.Start()
   while($http.IsListening){
     $c=$http.GetContext()
     $name=$c.Request.Url.AbsolutePath.Substring(1)
     $name
     if($name -in 'latest.yml','RetroLimpia-Instalador-4.0.16.exe'){
      $bytes=[IO.File]::ReadAllBytes("D:\$name")
      $c.Response.ContentLength64=$bytes.Length
      $c.Response.OutputStream.Write($bytes,0,$bytes.Length)
     }else{$c.Response.StatusCode=404}
     $c.Response.Close()
   }
  }
  Start-Sleep 3
  }
  Report 'START 4.0.15 no more input'
  Start-Process $exe
  $receipt="$base\puente-4.ok"
  for($i=0;$i -lt 150;$i++){
   Start-Sleep 2
   if($server){Receive-Job $server|ForEach-Object {Report "GET $_"}}
   if($i%6 -eq 0){
    $procs=(Get-Process RetroLimpia*,RL4016,setup -ErrorAction SilentlyContinue|Select-Object -ExpandProperty ProcessName -Unique) -join ','
    Report "processes=$procs app=$(Test-Path $app) reg=$((Get-ItemProperty $key -ErrorAction SilentlyContinue).DisplayVersion) err=$((Get-ItemProperty HKCU:\Software\Retropunk94\Puente -ErrorAction SilentlyContinue).Error)"
    if(Test-Path "$old\actualizador.log"){Get-Content "$old\actualizador.log" -Tail 18|Where-Object {$_ -like '*v4.0.15*'}|Select-Object -Last 2|ForEach-Object {Report $_}}
   }
   if((Test-Path $receipt) -and (Get-ItemProperty $reg).DisplayVersion -eq '4.0.16'){break}
  }
  Report "receipt $(Get-Content $receipt)"
  if((Get-Content $receipt) -ne '6.0.3 29 false'){throw 'profile verification'}
  Start-Sleep 12
  Report "bridge=$((Get-Item $exe).VersionInfo.FileVersion) installed=$((Get-ItemProperty $key).DisplayVersion)"
  if((Get-ItemProperty $reg).DisplayVersion -ne '4.0.16' -or (Get-Item $exe).VersionInfo.FileVersion -ne '4.0.16.0'){throw 'no bridge'}
  if((Get-FileHash "$dir\RetroLimpia-4.0.15.exe").Hash -ne $oldHash){throw 'recovery'}
  if((Get-ItemProperty $key).DisplayVersion -ne '6.0.3' -or (Get-FileHash $app).Hash -ne (Get-FileHash D:\new.exe).Hash){throw 'binary'}
  if(!(Get-Process retrolimpia-next -ErrorAction SilentlyContinue)){throw 'not running'}
  if([bool](Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -ErrorAction SilentlyContinue).RetroLimpia5 -ne $pref.inicioWindows){throw 'startup'}
  $after=Get-Content "$old\ajustes.json" -Raw|ConvertFrom-Json
  foreach($k in $pref.Keys){
    if($k -eq 'ultimaVersion'){continue}
    if((ConvertTo-Json $after.$k -Compress) -ne (ConvertTo-Json $pref[$k] -Compress)){throw "legacy change $k"}
  }
  Report 'PASS original settings, startup, binary, relaunch, rollback copy'
  # Read only the synthetic fixture in the isolated guest. Do not export its contents.
  $found=$false
  $expected=@{}
  foreach($k in $pref.Keys){
    if($k -in 'ultimaVersion','misJuegos'){continue}
    $expected[$k]='"'+$k+'":'+(ConvertTo-Json -InputObject $pref[$k] -Depth 6 -Compress)
  }
  $expected['misJuegos']='"misJuegos":[{"ruta":"C:\\Windows\\System32\\notepad.exe","nombre":"Sample"}]'
  foreach($log in Get-ChildItem -LiteralPath $profile -Recurse -File -Filter '*.log' -ErrorAction SilentlyContinue | Where-Object {$_.DirectoryName -like '*\Local Storage\leveldb'}){
    $stream=[IO.File]::Open($log.FullName,'Open','Read','ReadWrite')
    try{
     $buf=New-Object byte[] $stream.Length
     $n=$stream.Read($buf,0,$buf.Length)
     $txt=[Text.Encoding]::UTF8.GetString($buf,0,$n)
     if($txt.Contains('rl5Settings')){
       $missing=@($expected.Keys|Where-Object {!$txt.Contains($expected[$_])})
       if(!$missing.Count){$found=$true; Report "PASS persisted fixture fields=$($expected.Count)"}
       else{Report "Missing fields: $($missing -join ',')"}
     }
    }finally{$stream.Dispose()}
  }
  if(!$found){throw 'WebView persisted sample not found'}
  Report 'PASS WebView settings from disk'
  Get-Content "$old\relanzar.log" -Tail 3 -ErrorAction SilentlyContinue|ForEach-Object {Report $_}
 }
 Report 'DONE'
}catch{Report "FAIL $_ $($_.InvocationInfo.ScriptLineNumber)"}finally{if($server){Stop-Job $server};$port.Close()}
