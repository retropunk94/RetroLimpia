const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const src = fs.readFileSync('ui/service.js','utf8');
const orig = {idioma:'en',modoExperto:true,restosAutomaticos:false,puntoRestauracion:false,
 confianzaVista:true,diasCuarentena:19,inicioWindows:true,recordatoriosPreguntado:true,
 frecuenciaDias:11,ultimaRevision:1712345678901,procesosAviso:true,bandejaAvisada:true,
 notificaciones:false,tourVisto:true,ultimoResumen:'anterior',modoLigero:'on',
 mascota:'tranquila',mascotaPresentada:true,misJuegos:[{ruta:'C:\\Juegos\\Mi juego.exe',nombre:'Juego ñ'}],
 juegoAuto:true,juegoIntensidad:'equilibrado',juegoCerrar:['Sample'],juegoReabrir:false,
 juegoPartidas:34,formateoPasos:{test:true},sonidoAvisos:false,wgSolos:{app:true},wgOk:{test:'1.2'},wgNoAplica:{other:true}};
async function run(old, prior, start=true) {
 const state={rl5Settings:JSON.stringify(prior),getItem(k){return this[k]}};
 const calls=[];
 const window={__TAURI__:{core:{invoke:async (cmd,{op,arg}={})=>{
  if(cmd==='self_test')return false;
  calls.push(op);
  if(op==='bridgeReady')assert.ok(state.rl5Settings);
  return {bridge:true,saved:old,start,bridgeReady:true}[op];
 }}}};
 vm.runInNewContext(src,{window,localStorage:state});
 await window.rl.getSettings();
 return {calls,data:JSON.parse(state.rl5Settings||'null')};
}
(async()=>{
 const r=await run(orig);
 assert.deepEqual(r.data,orig);assert.deepEqual(r.calls,['bridge','saved','start','bridgeReady']);
 const prior={modoExperto:false,inicioWindows:false,idioma:'es'};
 const p=await run(orig,prior);
 assert.deepEqual(p.data,{...orig,...prior});assert.ok(!p.calls.includes('start'));
 for (const invalid of [{},null])assert.equal((await run(invalid)).data,null);
 assert.ok(!(await run(orig,undefined,false)).calls.includes('bridgeReady'));
 console.log('PASS',Object.keys(orig).length,'preferences, existing profile, missing data, startup error');
})().catch(e=>{console.error(e);process.exitCode=1});
