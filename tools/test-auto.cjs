const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const source=fs.readFileSync('ui/service.js','utf8');
async function lab(pref){
 const state={autoRL:pref,rl5Settings:'{}',getItem(k){return this[k]}};
 const listeners={}, calls=[], timers=[];
 let now=200000,modal=false;
 const window={__TAURI__:{core:{Channel:class {},invoke:async(cmd,args)=>{
   if(cmd==='self_test')return false;
   if(cmd==='desk')return false;
   calls.push(cmd);
   if(cmd==='updates'){assert.equal(args.automatic,true);return {ready:true,version:'6.0.3'}}
 }}}};
 const document={getElementById:()=>null,addEventListener:(k,v)=>listeners[k]=v,querySelector:()=>modal};
 const timer=fn=>{timers.push(fn)};
 vm.runInNewContext(source,{window,document,localStorage:state,Date:{now:()=>now},setTimeout:timer,setInterval:timer});
 await window.rl.getSettings();
 const tick=timers.find(fn=>fn.name==='autoTick');
 assert.ok(tick);
 return {tick,calls,state,rl:window.rl,advance:n=>now+=n,move:()=>listeners.pointermove(),modal:b=>modal=b};
}
(async()=>{
 const a=await lab(undefined);
 await a.tick();assert.deepEqual(a.calls,['updates']);
 a.advance(59999);await a.tick();a.move();a.advance(40000);await a.tick();
 a.advance(30000);a.modal(true);await a.tick();a.modal(false);
 a.rl.setBusy(true);await a.tick();a.rl.setBusy(false);
 assert.deepEqual(a.calls,['updates']);
 await a.tick();await a.tick();assert.deepEqual(a.calls,['updates','apply_ready']);
 const b=await lab('0');await b.tick();assert.deepEqual(b.calls,[]);
 b.rl.enableUpdates(true);await b.tick();b.rl.enableUpdates(false);b.advance(80000);await b.tick();
 assert.deepEqual(b.calls,['discard_ready','updates','discard_ready']);assert.equal(b.state.autoRL,'0');
 console.log('PASS background, idle, activity, dialogs, tasks, single install, opt-out and cancellation');
})().catch(e=>{console.error(e);process.exitCode=1});
