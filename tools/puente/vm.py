"""Run from dist/qa/vm51. Disposable QEMU lab. Only github and github-es enable networking."""
from pathlib import Path
import sys,io,hashlib
sys.path.insert(0,'lib')
import pycdlib
arch=sys.argv.pop()
official=arch in ('official','official-es')
online=official or arch in ('github','github-es')
variant=arch in ('x64-es','github-es','official-es')
if online: arch='x64'
if variant: arch='x64'
assert arch in ('x86','x64')
suffix='es' if variant else ('86' if arch=='x86' else '')
if online: suffix='ghes' if variant else 'gh'
if official: suffix='ofes' if variant else 'of'
assert hashlib.sha256(Path('../bridge/old.exe').read_bytes()).hexdigest()=='81d81ea3eb3493312653160a3ef51a40084c48183c81f4a21fdc5882c735381b'
iso=pycdlib.PyCdlib()
iso.new(interchange_level=3,joliet=3,vol_ident='RLBRIDGE')
data=[]
def add(name,p):
    opts=dict(iso_path='/F%05d.DAT;1'%len(data),joliet_path='/'+name)
    if isinstance(p,bytes):
        data.append(io.BytesIO(p))
        iso.add_fp(data[-1],len(p),**opts)
    else:
        data.append(p)
        iso.add_file(str(p),**opts)
add('go.cmd',b'@echo off\r\nif /i not "%COMPUTERNAME%"=="RLVM51" exit /b 2\r\npowershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File D:\\guest.ps1\r\n')
add('guest.ps1',Path(__file__).with_name('guest.ps1'))
if variant: add('spanish.txt',b'es')
add('old.exe','../bridge/old.exe')
if online: add('github.txt',b'RetroLimpia' if official else b'rl6-update-lab-4015')
for n in [] if online else ['RetroLimpia-Instalador-4.0.16.exe','latest.yml']:
    add(n,'../../puente-602/4.0.16/'+n)
add('new.exe',f'../verify-{arch}/retrolimpia-next.exe')
if not online: add('setup.exe',f'../../6.0.2/RetroLimpia-6.0.2-{arch}-setup.exe')
iso.write('bridge'+suffix+'.iso')
iso.close()
import subprocess,json,time
from PIL import Image
disk='lab.qcow2' if online or variant else f'lab{suffix}.qcow2'
args=['qemu/qemu-system-x86_64.exe','-L','qemu/share','-machine','pc','-accel','whpx','-cpu','host',
      '-m','3072' if suffix else '6144','-smp','4','-display','none','-nic','user,model=e1000' if online else 'none','-usb','-device','usb-tablet',
      '-rtc','base=localtime','-drive',f'file={disk},if=ide,index=0,format=qcow2,cache=writeback',
      '-drive',f'file=bridge{suffix}.iso,if=ide,index=2,media=cdrom,readonly=on','-boot','order=c','-snapshot',
      '-serial',"file:bridge6-"+(suffix if online else arch+("es" if variant else ""))+".log",'-qmp','stdio']
p=subprocess.Popen(args,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=open(f'qemu{suffix}.log','w'),creationflags=subprocess.CREATE_NO_WINDOW)
def send(cmd,**kw):
 p.stdin.write((json.dumps({'execute':cmd,'arguments':kw})+'\n').encode())
 p.stdin.flush()
 while True:
  l=p.stdout.readline()
  if not l:sys.exit(p.wait())
  j=json.loads(l)
  if 'return' in j:return j['return']
  if 'error' in j:print(j,flush=True);return
send('qmp_capabilities')
while p.poll() is None:
 send('screendump',filename=f'screen{suffix}.ppm')
 if Path(f'screen{suffix}.ppm').exists():
  with Image.open(f'screen{suffix}.ppm') as im:
   im.thumbnail((720,455))
   im.save(f'view{suffix}.png')
 if Path(f'control{suffix}.txt').exists():
  c=Path(f'control{suffix}.txt').read_text().strip()
  Path(f'control{suffix}.txt').unlink()
  if c=="verify":
   for k in ['meta_l-r','d','shift-semicolon','backslash','g','o','dot','c','m','d','ctrl-shift-ret']:
    send("human-monitor-command",**{"command-line":"sendkey "+k+" 70"})
    time.sleep(1.6 if k=='meta_l-r' else 0.18)
  elif c in ('system_powerdown','quit','system_reset'):
   send(c)
   if c != 'system_reset':
    try: sys.exit(p.wait(timeout=60))
    except subprocess.TimeoutExpired: print('VM still running',flush=True)
  elif c.startswith('sendkey '):send('human-monitor-command',**{'command-line':c})
 time.sleep(1)
