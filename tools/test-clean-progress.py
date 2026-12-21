"""Windows-only regression tests. All cleanup targets are synthetic, inside a fresh temp directory."""
import base64, json, os, subprocess, tempfile, time
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def body(name):
    load=lambda key:(root/'scripts'/f'{key}.ps1').read_text('utf-8-sig')
    return load(name).replace('. "$PSScriptRoot\\common.ps1"',load('common'))
def run(t,stop=False):
    env=dict(os.environ,TEMP=str(t/'temp'),ProgramData=str(t/'programdata'),RL_STOP_FILE=str(t/'stop'))
    script='& {\n'+body('limpieza')+'\n} -P ([Console]::In.ReadLine())'
    arg=base64.b64encode(json.dumps(dict(accion='limpiar',categorias=['temp_usuario'],estimados=5000)).encode())
    proc=subprocess.Popen(['powershell.exe','-NoProfile','-NonInteractive','-Command',script],env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    proc.stdin.write(arg+b'\n');proc.stdin.close()
    events=[]
    result=None
    for line in proc.stdout:
        if line.startswith(b'@@PROGRESS '):
            events.append(json.loads(line.split(b' ',1)[1]))
            if stop and events[-1]['files']>0 and events[-1]['pct']<100:
                (t/'stop').touch()
        elif line.startswith(b'@@RESULT '):
            result=json.loads(line.split(b' ',1)[1])
    assert proc.wait(timeout=10)==0 and result,proc.stderr.read()[:300]
    print('events',len(events),'start',events[0]['pct'],'last',events[-1]['pct'],'result',result,flush=True)
    assert events[0]['pct']==0 and events[0]['estimated']==5000
    if stop: assert any(0<e['pct']<100 for e in events)
    return result
with tempfile.TemporaryDirectory(prefix='rl-safe-') as tmp:
    t=Path(tmp);d=t/'temp'/'nested';d.mkdir(parents=True)
    (t/'outside').write_bytes(b'unrelated')
    for i in range(5000): (d/str(i)).write_bytes(b'abc')
    lock=(d/'0').open('rb')
    try:
        partial=run(t,True)
        assert partial['cancelado'] and 0<partial['eliminados']<5000
        (t/'stop').unlink()
        done=run(t)
        assert not done['cancelado'] and done['omitidos']==1
        assert done['categorias'][0]['motivos']=={'busy':1}
        assert done['categorias'][0]['liberado']==done['liberado']
        assert done['liberado']+partial['liberado']==4999*3
        assert (t/'outside').read_bytes()==b'unrelated'
    finally:lock.close()
    assert run(t)['liberado']==3
    protected=d/'readonly.tmp'
    protected.write_bytes(b'keep')
    protected.chmod(0o444)
    try:
        result=run(t)
        assert result['categorias'][0]['motivos']=={'readonly':1}
        assert result['liberado']==0 and protected.read_bytes()==b'keep'
    finally:
        protected.chmod(0o666)
    assert run(t)['liberado']==4
print('PASS progress, partial cancellation, locked file, byte counts and scope')
