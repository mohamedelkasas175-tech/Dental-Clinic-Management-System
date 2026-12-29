'use strict';
const {start} = require('../demo/server.cjs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {once} = require('node:events');
const {randomUUID} = require('node:crypto');

(async function verifyDemo() {
  const {origin, server, sample} = await start();
  try {
    const page = await (await fetch(origin + '/?device=EQ-001')).text();
    assert(page.includes('Local demo') && page.includes('/bridge.js'));
    assert(!page.includes('__CLINIC_PUBLIC_SALT__'));
    for (const pw of Object.values(sample)) assert(!page.includes(pw));
    const bridge = await (await fetch(origin + '/bridge.js')).text();
    const window = {crypto:globalThis.crypto};
    const browser = vm.createContext({
      window, crypto: window.crypto, URLSearchParams, btoa, TextEncoder,
      location:{search:'?device=EQ-001'},
      fetch(path, options) {
        assert.equal(path, '/rpc');
        return fetch(origin + path, {...options, headers:{...options.headers,origin}});
      }
    });
    vm.runInContext(bridge, browser);
    vm.runInContext(page.slice(page.indexOf('const clinicPublicSalt='), page.indexOf('let firstOverview=')),browser);
    const script = window.google.script;
    script.url.getLocation(loc => assert.equal(loc.parameter.device, 'EQ-001'));
    const rpc = (method,...args) => new Promise((ok, fail) =>
      script.run.withSuccessHandler(ok).withFailureHandler(fail)[method](...args));
    for (const [role, pw] of Object.entries(sample)) {
      const proof = await browser.deriveCredential(role,pw,'login');
      const {token, who, deviceUrl} = await rpc('clinicLogin',role,proof,'open');
      assert.equal(who,role);
      assert.equal(deviceUrl,origin+'/');
      const call = (key,...args) => rpc('clinicCall',token,key,args);
      const view = await call('getExecutiveOverview');
      assert.equal(view.equipment,3);
      assert.equal(view.materials,4);
      assert((await call('getExecutiveNotifications',{})).total > 0);
      assert.equal((await call('assetProfile','EQ-001')).files.length,0);
      if (role === 'Manager') {
        const confirmation = await browser.deriveCredential(role,pw,'view');
        const box = await rpc('clinicVault',token,confirmation);
        const decode = s => Buffer.from(s,'base64');
        const subtle = window.crypto.subtle;
        const material = await subtle.importKey('raw',Buffer.from(pw),'PBKDF2',false,['deriveKey']);
        const key = await subtle.deriveKey({name:'PBKDF2',salt:decode(box.salt),hash:'SHA-256',iterations:1000000},
          material,{name:'AES-GCM',length:256},false,['decrypt']);
        const unlocked = JSON.parse(Buffer.from(await subtle.decrypt({
          name:'AES-GCM', iv:decode(box.iv), additionalData:Buffer.from('Clinic-v2:manager-vault')
        },key,decode(box.blob))).toString());
        assert(Object.keys(unlocked).length===3 && Object.keys(sample).every(n=>unlocked[n]===sample[n]));
        await call('updateMaintenanceRequest',{id:'MR-001',status:'Completed',assignedTo:'U2',
          completionDate:view.executive.today,actionTaken:'Checked switch',cost:14});
        assert.equal((await call('getMaintenanceRequestById','MR-001')).completionDate,view.executive.today);
        const order = {requestId:randomUUID(),supplierId:'S1',createdById:'U1',department:'Ortho',status:'Draft',
          items:[{materialId:'M2',quantity:2,unitPrice:10}]};
        const {poId} = await call('savePurchaseOrder',order);
        assert.equal((await call('savePurchaseOrder',order)).poId,poId);
        assert.equal((await call('getPurchaseOrders'))[0].total,'20.00');
        const card = await call('stockCard','M2');
        assert.equal(card.balance,5);
        const request = {type:'Receive', id:'M2', qty:2, batch:'Practice', version:card.version, request:randomUUID()};
        assert.equal((await call('postStock',request)).after,7);
        assert.equal((await call('postStock',request)).replay,true);
        assert((await call('governance',{})).rows.some(row=>row[3]==='View credentials'));
      } else {
        await assert.rejects(call('governance',{}),/Access denied/);
        assert.equal((await call('stockCard','M2')).balance,7);
      }
      await rpc('clinicLogout',token);
      await assert.rejects(call('getExecutiveOverview'),/SESSION_EXPIRED/);
      console.log(role + ' local demo passed');
    }
  } finally {
    server.close();
    await once(server,'close');
  }
})().catch(e=>{ console.error(e.message); process.exitCode=1; });

