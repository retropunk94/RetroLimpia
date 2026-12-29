"""Empaquetado local, sin publicación. Desde la raíz del proyecto."""
from hashlib import sha256
import json, subprocess, zipfile
from pathlib import Path

def digest(path):
    h=sha256()
    with path.open('rb') as f:
        for block in iter(lambda:f.read(1048576),b''):
            h.update(block)
    return h.hexdigest()

version=json.loads(Path('src-tauri/tauri.conf.json').read_text('utf8'))['version']
name='RetroLimpia-'+version
out=Path('dist')/version
release=json.loads((out/'latest.json').read_text('utf8'))
if release['version']!=version: raise ValueError('Versión distinta')
portable=[]
for platform,arch in [('x86_64','x64'),('i686','x86'),('aarch64','arm64')]:
    if 'windows-'+platform not in release['platforms']: continue
    pkg=f'{name}-{arch}-setup.exe'
    entry=release['platforms']['windows-'+platform]
    url=f'https://github.com/retropunk94/RetroLimpia/releases/download/v{version}/{pkg}'
    if entry['url']!=url or entry['signature']!=(out/(pkg+'.sig')).read_text().strip():
        raise ValueError('Manifiesto incorrecto '+arch)
    portable.append(out/f'{name}-{arch}-portable.exe')
def make_zip(target, files, flatten=False):
    with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=7) as z:
        for p in sorted(files):
            if p.is_file() and not p.is_symlink() and not p.as_posix().startswith('ui/suite/'):
                z.write(p,p.name if flatten else p.as_posix())
    with zipfile.ZipFile(target,'r') as z:
        if z.testzip(): raise ValueError('ZIP dañado')
make_zip(out/(name+'-Windows-portable.zip'),portable+[Path('tools/Iniciar.cmd'),Path('LICENSE'),Path('VERIFICACION-6.md'),Path('ui/fonts/OFL-audiowide.txt')],True)
sources=set(Path(p) for p in subprocess.check_output(['git','ls-files','-z']).decode().split('\0') if p)
for folder in ['tools/puente','ui','suite','src-tauri/src','src-tauri/icons']:
    sources.update(Path(folder).rglob('*'))
sources.update(Path('src-tauri')/p for p in ['Cargo.toml','Cargo.lock','build.rs','tauri.conf.json','updater.pub'])
sources.update(Path('tools')/p for p in ['Iniciar.cmd','offline.json','bench-lab.ps1','test-lab.cjs','test-apoyo.cjs','test-six.cjs','guest-six.ps1','vm-six.py','distribucion.py','paquete-5.ps1','firmar-local.ps1','verificar-offline.ps1','webview-arm64.ps1','idiomas-nsis.ps1','test-quarantine.ps1','test-update.ps1','armar-51.ps1'])
sources.update(map(Path, ['VERIFICACION-6.md','VERIFICACION-5.md', 'renderer/aportar.css', 'renderer/js/aportar.js']))
if any(p.suffix in ['.dpapi','.key','.pem','.log'] or '.private.' in p.name or p.name.startswith('.env') for p in sources):
    raise ValueError('Revisar lista de fuentes')
make_zip(out/(name+'-fuentes.zip'),sources)
sums=out/'SHA256SUMS.txt'
files=sorted(p for p in out.iterdir() if p.is_file() and p!=sums)
sums.write_text(''.join(digest(p)+'  '+p.name+'\n' for p in files),encoding='ascii')
print(len(files),'archivos con SHA256')
