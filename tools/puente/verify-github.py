from pathlib import Path
import hashlib,json,re
from datetime import datetime
base=Path(__file__).resolve().parents[2]/'dist'/'puente-602'
proof=base/'pruebas-github'
before,after=[json.loads((proof/name).read_text('utf-8-sig')) for name in ('antes.json','despues.json')]
for feed in (before,after):
    assert feed['url']=='https://github.com/retropunk94/rl6-update-lab-4015/releases/tag/v6.0.2'
    assert {a['name'] for a in feed['assets']}=={'latest.yml','RetroLimpia-Instalador-4.0.16.exe'}
    for a in feed['assets']:
        data=(base/'4.0.16'/a['name']).read_bytes()
        assert a['digest']=='sha256:'+hashlib.sha256(data).hexdigest()
        assert a['size']==len(data)
for a in after['assets']:
    old=next(b for b in before['assets'] if b['name']==a['name'])
    print(a['name'],a['downloadCount']-old['downloadCount'],'downloads')
for variant,n in [('gh',27),('ghes',29)]:
    log=(proof/('bridge6-'+variant+'.log')).read_text('utf8',errors='replace')
    assert 'FAIL' not in log
    assert 'https://github.com/retropunk94/rl6-update-lab-4015/releases/download/v6.0.2/' in log
    assert 'Instalando copia comprobada' in log
    for line in ['GITHUB provider github owner retropunk94 repo rl6-update-lab-4015','PASS GitHub releases.atom v6.0.2','START 4.0.15 no more input','receipt 6.0.2 29 false','bridge=4.0.16.0 installed=6.0.2','PASS original settings, startup, binary, relaunch, rollback copy',f'PASS persisted fixture fields={n}','PASS WebView settings from disk','DONE']:
        assert line in log,(variant,line)
    def event(label):
        return datetime.strptime(re.search(r'^(\d\d:\d\d:\d\d) '+label,log,re.M).group(1),'%H:%M:%S')
    print('PASS',variant,n,'fields',(event('receipt')-event('START')).seconds,'seconds')
