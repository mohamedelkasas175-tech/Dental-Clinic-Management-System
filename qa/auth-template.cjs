// Exercise the shipped template and verifier together, using disposable accounts.
// No live URLs, external service calls, real passwords or operator data.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const source = read('src/Code.gs');
const html = read('src/Index.html');
const roles = ['Manager','Reception','Secretary'];
const pairs = roles.map(role=>[role,crypto.randomBytes(24).toString('base64url')]);
const plain = Object.fromEntries(pairs);
const random = n => crypto.randomBytes(n).toString('hex');

// A synthetic record for compatibility testing only. No migration of real credentials.
function boundSample() {
  const pepper = crypto.randomBytes(32).toString('base64');
  const seed = random(24);
  const userSalts = Object.fromEntries(roles.map(role=>[role,random(16)]));
  const accounts = {};
  for (const name of roles) {
    accounts[name] = {};
    const input = crypto.createHash('sha256').update(userSalts[name]+':'+plain[name]).digest();
    for (const purpose of name==='Manager'?['login','view']:['login']) {
      const salt = 'Clinic-v2:'+seed+':'+purpose+':'+name.toLowerCase();
      const proof = crypto.pbkdf2Sync(input,salt,600000,32,'sha256').toString('base64');
      accounts[name][purpose] = crypto.createHmac('sha256',pepper)
        .update([name,purpose,proof].join(':')).digest('base64');
    }
  }
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(plain.Manager,salt,600000,32,'sha256');
  const cipher = crypto.createCipheriv('aes-256-gcm',key,iv);
  const blob = Buffer.concat([cipher.update(JSON.stringify(plain)),cipher.final(),cipher.getAuthTag()]);
  const vault = {salt:salt.toString('base64'),iv:iv.toString('base64'),blob:blob.toString('base64')};
  return {CLINIC_PEPPER_V2:pepper,CLINIC_AUTH_V2:JSON.stringify({
    env:'release',v:2,format:'bound-v1',accounts,seed,userSalts,vault
  })};
}

async function exercise(settings, passwords) {
  let template = html;
  const server = vm.createContext({require,Buffer,URL,TextEncoder,settings,HtmlService:{
    createHtmlOutputFromFile:()=>({getContent:()=>template}),
    createHtmlOutput:body=>({body,setTitle(){return this},addMetaTag(){return this}})
  }});
  const app = vm.runInContext([read('qa/mock.js'),read('qa/release-mock.js'),
    'Object.assign(props,settings);',source,
    '({doGet,clinicLogin,clinicCall,clinicVault,clinicLogout,authSettings_})'].join('\n'),server);
  const render = ()=>app.doGet().body;
  const page = render();
  const slot = 'const accountSalts=null;';
  assert(html.includes(slot));
  template = html.replace(slot,'const accountSalts=/*public metadata*/null;');
  assert(render()===page);
  template = template.replace('/*public metadata*/','');
  assert(render()===page);
  for (const marker of [slot,'__CLINIC_PUBLIC_SALT__']) {
    template = html.replace(marker,'');
    assert.throws(render,/mismatch/);
    template = html + marker;
    assert.throws(render,/mismatch/);
  }
  const record = JSON.parse(settings.CLINIC_AUTH_V2);
  const check = value=>app.authSettings_(JSON.stringify(value),settings.CLINIC_PEPPER_V2,'release');
  assert.throws(()=>check({...record,format:'unsupported'}),/not configured/);
  if (record.format) assert.throws(()=>check({...record,userSalts:{}}),/not configured/);
  for (const privateValue of [settings.CLINIC_PEPPER_V2,record.vault.blob,record.accounts.Manager.view,
      ...roles.map(n=>record.accounts[n].login), ...Object.values(passwords)]) {
    assert(!page.includes(privateValue), 'Private configuration in rendered HTML');
  }
  const client = vm.createContext({window:{crypto:crypto.webcrypto},crypto:crypto.webcrypto,
    TextEncoder,TextDecoder,btoa,atob});
  vm.runInContext(page.slice(page.indexOf('const clinicPublicSalt='),page.indexOf('let firstOverview=')),client);
  for (const who of roles) {
    const proof = await client.deriveCredential(' '+who.toLowerCase()+' ',passwords[who],'login');
    const result = app.clinicLogin(who,proof,'open');
    assert(result.who===who);
    const token = result.token;
    if (who === 'Manager') {
      const v = app.clinicVault(token,await client.deriveCredential(who,passwords[who],'view'));
      const base = await crypto.webcrypto.subtle.importKey('raw',Buffer.from(passwords[who]),'PBKDF2',false,['deriveKey']);
      Object.assign(client,{base,v});
      const start = page.indexOf('const bytes=x=>Uint8Array.from(atob(x)');
      const end = page.indexOf('if(!valid()){button.disabled=false',start);
      assert(start>0 && end>start);
      const unlocked = await vm.runInContext('(async()=>{const valid=()=>true;'+page.slice(start,end)+';return data})()',client);
      assert(roles.every(role=>unlocked[role]===passwords[role]));
    } else {
      assert.throws(()=>app.clinicCall(token,'governance',[{}]),/Access denied/);
    }
    assert(app.clinicLogout(token));
    assert.throws(()=>app.clinicCall(token,'getExecutiveOverview',[]),/SESSION_EXPIRED/);
  }
  console.log((record.format||'v2')+' template, three roles, vault and sign-out passed');
}

if (require.main===module) {
  exercise(boundSample(),plain).catch(()=>{console.error('Synthetic template test failed');process.exitCode=1});
}
module.exports = {exercise};
