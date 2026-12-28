const {JSDOM}=require('../dist/qa/node_modules/jsdom');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const w=new JSDOM('',{runScripts:'outside-only'}).window;
const gpu={fabricante:'nvidia',versionNvidia:'621.40',descargaNvidia:'621.47'};
const S={busy:{label:'Limpieza',start:Date.now()-180000},hardware:{gpus:[gpu]},drivers:{problemas:[],drivers:[],respaldos:[]},updates:{windows:[]}};
Object.assign(w,{S,L:x=>x,esc:String,fmtBytes:String,buscarDriversWU(){},sinDriver(){},marcaEquipo(){},head:(a,b,c)=>c,banners:()=>'',GPU_LINKS:{nvidia:['NVIDIA','https://www.nvidia.com/']}});
const read=f=>fs.readFileSync('renderer/js/'+f+'.js','utf8');
const views=read('04-vistas');
w.eval(read('01-ui-datos')+'\n'+views.slice(views.indexOf('function viewDrivers()'),views.indexOf('// Busca drivers nuevos en Windows Update'))+'\nObject.assign(window,{viewDrivers,progressHTML,updateProgressOnly});');
const doc=w.document;
doc.body.innerHTML=w.progressHTML();
assert.match(doc.body.textContent,/Sin nuevos datos/);
assert.doesNotMatch(doc.body.textContent,/Quedan|Sigue trabajando/);
const btn=doc.querySelector('button');
btn.focus();
Object.assign(S.busy,{pct:56,detail:{files:56,estimated:100,removed:55,skipped:1,done:0,total:1},ultimo:Date.now()});
w.updateProgressOnly();
assert.equal(doc.activeElement,btn);
assert.match(doc.body.textContent,/≈ 56%/);
assert.match(doc.body.textContent,/Omitidos 1/);
assert.doesNotMatch(doc.body.textContent,/Sin nuevos datos/);
S.busy=null;
const html=w.viewDrivers();
for(const str of ['621.40','621.47','Volver a comprobar','Windows Update no ofrece']) assert.ok(html.includes(str),str);
delete gpu.descargaNvidia;
assert.match(w.viewDrivers(),/sin confirmar/);
assert.doesNotMatch(w.viewDrivers(),/621\.47|Tus drivers están bien/);
S.settings={modoExperto:false};
w.PNP_CODES={10:['No puede arrancar.','Cannot start.']};
S.drivers.problemas=[{codigo:10,dispositivo:'AMD PSP Device',id:'sample'}];
assert.match(w.viewDrivers(),/Código 10/);
assert.match(w.viewDrivers(),/chipset/);
w.close();
console.log('OK progreso, foco, inactividad y versiones NVIDIA');

w.eval(views.slice(views.indexOf('function cleanPending()'),views.indexOf('function viewLimpieza()'))+
  '\nObject.assign(window,{cleanPending,cleanSummary})');
Object.assign(w,{JUNK:{shaders:['Gráficos','Graphics']},arr:a=>a});
S.busy=null;
S.junk={categorias:[{id:'shaders',tamano:123},{id:'temp_usuario',tamano:456},{id:'papelera',tamano:1}]};
S.cleanReport={liberado:80,categorias:[{id:'shaders',liberado:80,motivos:{busy:1,readonly:2}},{id:'papelera',liberado:0,motivos:{other:1}}]};
assert.deepEqual([...w.cleanPending()],['shaders']);
assert.match(w.cleanSummary(),/En uso × 1 · Solo lectura × 2/);
assert.match(w.cleanSummary(),/se suelta al reiniciar/);
S.junk.categorias[0].tamano=0;
assert.doesNotMatch(w.cleanSummary(),/retryCleanup/);
console.log('PASS cleanup summary and retry scope');

async function gameRecovery(){
  let result={ok:false,pendientes:['power']},params,settingsWrites=0,toasts=0;
  Object.assign(w,{obj:x=>x||{},arr:x=>x||[],taskC:(_label,fn)=>fn(),toast:()=>toasts++,retroReacciona(){},rl:{
    run:async(_,p)=>{
      if(p.accion==='listar') return {activo:!result.ok,apps:[],serviciosPendientes:result.serviciosPendientes,estado:{desde:new Date().toISOString(),intensidad:'equilibrado'}};
      params=p;
      return result;
    },
    setSettings:async patch=>{settingsWrites++;return patch}
  }});
  Object.assign(S,{settings:{juegoReabrir:true},info:{juegoActivo:true}});
  w.eval(read('04d-juego')+'\nObject.assign(window,{juegoOff,viewJuego,retryGameServices})');
  await w.juegoOff();
  assert.equal(settingsWrites,0);
  assert.equal(toasts,0);
  assert.equal(S.info.juegoActivo,true);
  assert.equal(params.reabrir,true);
  assert.match(w.viewJuego(),/Restauración incompleta/);
  assert.match(w.viewJuego(),/juegoEmergency/);
  result={ok:true,minutos:2};
  await w.juegoOff(true);
  assert.equal(params.reabrir,false);
  assert.equal(S.info.juegoActivo,false);
  assert.equal(settingsWrites,1);
  result={ok:true,serviciosPendientes:['bits']};
  await w.juegoOff();
  assert.equal(S.info.juegoActivo,false);
  assert.match(w.viewJuego(),/retryGameServices/);
  assert.match(w.viewJuego(),/bits/);
  result={ok:true};
  await w.retryGameServices();
  assert.equal(params.soloServicios,true);
  assert.equal(settingsWrites,2);
  assert.doesNotMatch(w.viewJuego(),/retryGameServices/);
  console.log('PASS failed restore, no false success, emergency without reopening');
}
gameRecovery().catch(e=>{console.error(e);process.exitCode=1});
