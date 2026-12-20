const {JSDOM} = require('../dist/qa/node_modules/jsdom');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const live = require('../package.json').retrolimpia;
const config = {paypal:'https://streamelements.com/retropunk94/tip',stripe:''};
const {window:w} = new JSDOM(fs.readFileSync('ui/index.html','utf8'),{runScripts:'outside-only'});
const tick = () => new Promise(resolve => setImmediate(resolve));
const calls = [];
const synthetic = 'https://buy.stripe.com/ExampleOnly123';
w.__TAURI__ = {core:{invoke:async(name,{op}) => {
  assert.equal(name,'desk'); assert.equal(op,'support'); return config;
}}};
w.rl = {open:async url => calls.push(url)};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.HTMLDialogElement.prototype.close=function(){this.dispatchEvent(new w.Event('close'))};
w.eval(fs.readFileSync('renderer/js/aportar.js','utf8'));
(async()=>{
  await tick();
  const q=w.document.getElementById('supportQuick');
  assert.equal(q.hidden,false);
  q.click();
  const methods = () => w.document.querySelectorAll('.rl-method');
  assert.equal(methods().length, config.stripe ? 2 : 1);
  methods()[methods().length - 1].click(); await tick();
  assert.deepEqual(calls,[config.paypal]);
  for(const stripe of [null,'','https://buy.stripe.com/test_123','https://buy.stripe.com.invalid/abc',synthetic+'?url=other','http://buy.stripe.com/abc']){
    assert.equal(w.rlSupport.methods({stripe}).length,0);
  }
  const demo={...config,stripe:synthetic};
  w.rlSupport.show(demo,(es,en)=>en);
  assert.equal(methods().length,2);
  assert.match(methods()[0].textContent,/Credit or debit card/);
  methods()[0].click(); await tick();
  assert.deepEqual(calls,[config.paypal,synthetic]);
  const direct='https://www.paypal.com/ncp/payment/EXAMPLEONLY12';
  assert.ok(w.rlSupport.methods(live).length);
  for(const paypal of [direct+'?redirect=bad',direct+'/other',direct.replace('.com/','.com.invalid/'),direct.replace('https','http'),'https://www.paypal.com/signin']){
    assert.equal(w.rlSupport.methods({paypal}).length,0);
  }
  w.rlSupport.show({paypal:direct,stripe:synthetic});
  assert.equal(methods().length,1);
  assert.match(methods()[0].textContent,/paypal\.com/);
  assert.match(w.document.getElementById('rl-support').textContent,/invitado/);
  methods()[0].click();await tick();
  assert.deepEqual(calls,[config.paypal,synthetic,direct]);
  const kofi='https://ko-fi.com/retropunk94';
  assert.equal(live.kofi,kofi);
  assert.equal(w.rlSupport.methods(live)[0][1],kofi);
  for (const bad of [kofi+'/other',kofi+'?redirect=bad',kofi.replace('ko-fi.com','ko-fi.com.invalid'),kofi.replace('https','http'),'https://ko-fi.com/other']) {
    assert.equal(w.rlSupport.methods({kofi:bad}).length,0);
  }
  w.rlSupport.show({...config,kofi});
  assert.equal(methods().length,2);
  assert.match(methods()[0].textContent,/Tarjeta de débito o crédito.*Ko-fi/);
  assert.match(methods()[1].textContent,/PayPal.*StreamElements/);
  assert.match(w.document.getElementById('rl-support').textContent,/Visa o Mastercard/);
  methods()[0].click(); await tick();
  assert.equal(calls.at(-1),kofi);
  w.rl.open=async()=>{throw Error()};
  w.rlSupport.show(demo);methods()[0].click();await tick();
  assert.match(w.document.querySelector('#rl-support [role=status]').textContent,/No se pudo/);
  assert.equal(methods()[0].disabled,false);
  console.log('PASS support links, disabled/test/invalid URLs, English, Spanish, retry. No real payments.');
})().catch(e=>{console.error(e);process.exitCode=1});
