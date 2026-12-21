"""Run from dist/qa/vm51. Uses the offline, disposable QEMU lab only."""
from pathlib import Path
import sys,io,hashlib
sys.path.insert(0,'lib')
import pycdlib
arch=sys.argv.pop()
assert arch in ('x86','x64')
suffix='86' if arch=='x86' else ''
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
add('guest.ps1',Path(__file__).with_name('guest-six.ps1'))
for name in ['modojuego','limpieza','common']:
    add(name+'.ps1',b'\xef\xbb\xbf'+(Path(__file__).resolve().parents[1]/'scripts'/(name+'.ps1')).read_text('utf-8-sig').encode())
add('test-game.ps1',Path(__file__).with_name('test-game.ps1'))
add('Autounattend.xml',b'<!-- Lab only -->')
add('old.exe',f'../../6.0.2/RetroLimpia-6.0.2-{arch}-setup.exe')
add('new.exe',f'../verify-{arch}/retrolimpia-next.exe')
add('offline.exe',f'../../6.0.3/RetroLimpia-6.0.3-{arch}-offline.exe')
add('plugin.exe',f'test6{suffix}.exe')
name=f'RetroLimpia-6.0.3-{arch}-setup.exe'
add(name,'../../6.0.3/'+name)
add('latest.json','../../6.0.3/latest.json')
iso.write('six'+suffix+'.iso')
iso.close()
import subprocess,json,time
from PIL import Image
disk=f'lab{suffix}.qcow2'
args=['qemu/qemu-system-x86_64.exe','-L','qemu/share','-machine','pc','-accel','whpx','-cpu','host',
      '-m','3072' if suffix else '6144','-smp','4','-display','none','-nic','none','-usb','-device','usb-tablet',
      '-rtc','base=localtime','-drive',f'file={disk},if=ide,index=0,format=qcow2,cache=writeback',
      '-drive',f'file=six{suffix}.iso,if=ide,index=2,media=cdrom,readonly=on','-boot','order=c','-snapshot',
      '-serial',f'file:six{suffix}.log','-qmp','stdio']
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
   for k in ['meta_l-r','d','shift-semicolon','backslash','g','o','dot','c','m','d','ret']:
    send("human-monitor-command",**{"command-line":"sendkey "+k+" 70"})
    time.sleep(1.6 if k=='meta_l-r' else 0.18)
  elif c in ('system_powerdown','quit','system_reset'):
   send(c)
   if c != 'system_reset':
    try: sys.exit(p.wait(timeout=60))
    except subprocess.TimeoutExpired: print('VM still running',flush=True)
  elif c.startswith('sendkey '):send('human-monitor-command',**{'command-line':c})
 time.sleep(1)