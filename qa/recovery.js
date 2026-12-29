// Local recovery rehearsal using synthetic fixtures only. No production state or credentials.
const roles=['Manager','Reception','Secretary'];
authConfig_.accounts=Object.fromEntries(roles.map(v=>[v,{}]));
const sessions=roles.map(r=>issueSession_(r));
const rpc=(n,m,...xs)=>clinicCall(sessions[n],m,xs);
const item=()=>rpc(0,'stockCard','M2');
const schedule={id:'EQ-001',action:'Schedule',next:iso(1),months:2};
const plan=rpc(1,'saveService',schedule);
fails(()=>rpc(2,'saveService',{...schedule,months:4}),/changed/);
const completed=rpc(2,'saveService',{id:'EQ-001',action:'Complete',version:plan.ref,done:iso(),work:'Inspection',cost:58});
const bytes=Buffer.from('%PDF-1.4\n'+'Sample for recovery\n'.repeat(6200)+'%%EOF').toString('base64');
const doc={id:'EQ-001',ref:completed.ref,name:'sample.pdf',kind:'Invoice',mime:'application/pdf',data:bytes};
const file=rpc(1,'attachDeviceFile',doc);
const order={requestId:crypto.randomUUID(),supplierId:'S1',createdById:'U1',department:'Ortho',status:'Draft',items:[{materialId:'M2',quantity:4,unitPrice:25}]};
const saved=rpc(2,'savePurchaseOrder',order);
const req=(n,version)=>({id:'M2',request:crypto.randomUUID(),type:'Issue',qty:n,version,note:'Rehearsal'});
const initial=item().version;
const txn=req(2,initial),also=req(2,initial);
eq(rpc(1,'postStock',txn).after,3);
fails(()=>rpc(2,'postStock',also),/changed/);
eq(rpc(2,'postStock',{...also,version:item().version}).after,1);
eq(item().balance,1);
eq(item().history.length,2);
const record=()=>({stock:item(),overview:rpc(0,'getExecutiveOverview'),asset:rpc(0,'assetProfile','EQ-001'),notifications:rpc(0,'getExecutiveNotifications',{}),order:rpc(0,'getPurchaseOrderDetails',saved.poId),log:rpc(0,'governance',{})});
const sample=JSON.stringify(record());
const journal=()=>Object.fromEntries(Object.entries(props).filter(([k])=>k.startsWith('clinicPO:')));
const capture=()=>JSON.stringify({sheets:Object.fromEntries(Object.entries(tables).map(([k,v])=>[k,v.rows])),journal:journal()});
const dump=capture();
for(const s of sessions)eq(dump.includes(s),false);
eq(Object.keys(tables).length,12);eq(Object.keys(journal()).length,1);
const backup=JSON.parse(dump);
eq(backup.sheets['Device Documents'][1][10]>1,true);
eq(backup.sheets['Inventory Ledger'].length,3);
eq(backup.sheets['Device Service Log'].length,3);
eq(backup.sheets.Governance.length>6,true);
const dayCol=backup.sheets['Purchase orders'].findIndex(r=>r[0]===saved.poId);
eq(dayCol>0,true);
const restore=()=>{
 for(const key of Object.keys(tables))delete tables[key];
 for(const key of Object.keys(journal()))delete props[key];
 cache.clear();clinicBook_=undefined;
 const data=JSON.parse(dump);
 for(const [key,rows] of Object.entries(data.sheets)){const tab=add(key);tab.rows=rows;}
 tables['Purchase orders'].rows[dayCol][1]=new Date(tables['Purchase orders'].rows[dayCol][1]);
 Object.assign(props,data.journal);
 for(let i=0;i<roles.length;i++){
  fails(()=>rpc(i,'getExecutiveOverview'),/SESSION_EXPIRED/);
  sessions[i]=issueSession_(roles[i]);
 }
};
const value=tables['Device Documents'].rows[1][12];
tables['Device Documents'].rows[1][12]=value.slice(0,-8);
fails(()=>rpc(2,'deviceFile','EQ-001',file.ref),/incomplete/);
restore();eq(capture(),dump);eq(JSON.stringify(record()),sample);
for(const i of [0,1,2]){
 eq(rpc(i,'deviceFile','EQ-001',file.ref).data===bytes,true);
 eq(rpc(i,'assetProfile','EQ-001').total,100);
 eq(rpc(i,'stockCard','M2').balance,1);
 eq(rpc(i,'getExecutiveOverview').executive.purchases,100);
 eq(rpc(i,'getPurchaseOrderDetails',saved.poId).items.length,1);
}
eq(rpc(1,'postStock',txn).replay,true);
eq(rpc(2,'savePurchaseOrder',order).replayed,true);
eq(rpc(1,'attachDeviceFile',doc).duplicate,true);
eq(item().balance,1);eq(item().history.length,2);
eq(tables['Device Documents'].rows.length,2);
eq(tables['Purchase orders'].rows.filter(r=>r[0]===saved.poId).length,1);
eq(tables['Purchase Order Items'].rows.filter(r=>r[1]===saved.poId).length,1);
eq(tables['Purchase orders'].rows.filter(r=>r[8]==='=formula').length,100);
eq(tables['Purchase Order Items'].rows.filter(r=>r[5]==='=formula').length,100);
eq(rpc(0,'governance',{area:'Inventory',user:'Reception',action:'Issue'}).rows.map(r=>r[5]),['Replay','Success']);
restore();eq(capture(),dump);eq(JSON.stringify(record()),sample);
console.log(count,'synthetic recovery, reconciliation and retry assertions passed across 12 sheets');
