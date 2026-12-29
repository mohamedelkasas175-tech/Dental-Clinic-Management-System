
const u='Manager',token='t'.repeat(72);authConfig_.accounts={Manager:{},Reception:{},Secretary:{}};const setActor=who=>{const issued=Date.now(),k=sessionKey_(token);cache.set(k,JSON.stringify({who,issued}));cache.set(k+":seen",String(issued))};setActor(u)
const rpc=(key,...args)=>clinicCall(token,key,args),id='EQ-001';
const verifyProfile=()=>rpc('assetProfile',id);
const before=verifyProfile();eq(before.files.length,0);eq(before.history.length,2);eq(before.total,42);eq(before.plan,null);
eq(getEquipmentPage_({}).rows.length,25);eq(getEquipmentPage_({}).source,'index');
const pages=[1,2,3].map(page=>getEquipmentPage_({page,pageSize:30}));eq(pages.map(p=>p.rows.length),[30,30,1]);eq(new Set(pages.flatMap(v=>v.rows.map(r=>r.id))).size,61)
eq(getEquipmentPage_({search:'eq-061'}).total,1);eq(readCalls_.equipmentEditor(id).options.statuses,['Active']);eq(readCalls_.getUserFormOptions().roles,['Manager'])
eq(addMonths_('2028-01-31',1),'2028-02-29');eq(addMonths_('2026-12-31',2),'2027-02-28')
fails(()=>rpc('saveService',{id,action:'Schedule',next:'2026-02-29',months:1}),/Invalid date/);
fails(()=>rpc('saveService',{id,action:'Schedule',next:iso(),months:0}),/interval/)
const save=x=>rpc('saveService',{id,action:'Schedule',next:iso(),months:1,...x})
const v=save({});eq(verifyProfile().plan.version,v.ref);eq(rpc('serviceAgenda').list[0].due.days,0);
eq(rpc('getExecutiveNotifications',{type:'Service',severity:'Critical'}).total,1);
fails(()=>save({}),/changed/);fails(()=>save({action:'Complete',done:iso(1),version:v.ref,work:'done'}),/valid/);
const finish=save({action:'Complete',version:v.ref,done:iso(),cost:115.75,work:'Done'});
eq(verifyProfile().total,157.75);eq(verifyProfile().history.length,3);eq(verifyProfile().plan.next,addMonths_(iso(),1))
eq(rpc('getExecutiveOverview').executive.maintenance,157.75);
const pause=save({version:finish.ref,action:'Pause'});eq(rpc('getExecutiveNotifications',{type:'Service'}).total,0);eq(verifyProfile().plan.enabled,false)
const resume=save({version:pause.ref,next:iso(-1)});eq(rpc('serviceAgenda').list[0].due.days,-1);
eq(rpc('getExecutiveNotifications',{type:'Warranty'}).total,4);eq(rpc('getExecutiveNotifications',{type:'Warranty',severity:'Critical'}).total,2)
const fixture={id,name:'receipt.pdf',kind:'Invoice',mime:'application/pdf',ref:finish.ref,data:Buffer.from('%PDF-1.4\n'+'Sample test\n'.repeat(4000)+'%%EOF').toString('base64')}
const up=(x)=>rpc('attachDeviceFile',{...fixture,...x});
const file=up({});eq(up({}).duplicate,true);eq(verifyProfile().files.length,1);eq(rpc('deviceFile',id,file.ref).data,fixture.data);fails(()=>rpc('deviceFile','EQ-002',file.ref),/unavailable/)
fails(()=>up({kind:'Photo'}),/photo/);fails(()=>up({ref:'bad'}),/service/);fails(()=>up({data:fixture.data.repeat(50)}),/Invalid file/);
const img='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVQYV2NgYAAAAAMAASsJTYQAAAAASUVORK5CYII=';
for(const kind of ['Photo','Warranty']){const p=up({kind,data:img,mime:'image/png',name:'one.png',ref:''});eq(rpc('deviceFile',id,p.ref).data,img)}
eq(verifyProfile().files.length,3);
const order={requestId:'unique_test_request_id',supplierId:'S1',createdById:'U1',department:'Ortho',status:'Draft',items:[{materialId:'M1',quantity:2,unitPrice:10},{materialId:'M2',quantity:3,unitPrice:15}]};
fails(()=>savePurchaseOrderCore_(order,true),/Synthetic failure/);eq(tables['Purchase orders'].rows.filter(r=>r[0]).length,0);eq(tables['Purchase Order Items'].rows.filter(r=>r[0]).length,0);
eq(savePurchaseOrder_(order).poId,'PO-001');eq(savePurchaseOrder_(order).replayed,true);eq(tables['Purchase orders'].rows.filter(r=>r[0]).length,1);eq(tables['Purchase Order Items'].rows.filter(r=>r[0]).length,2);
eq(rpc('getExecutiveOverview').executive.purchases,65);eq(rpc('getExecutiveOverview').lowStock,2);
eq(tables['Purchase orders'].rows.filter(r=>r[8]==='=formula').length+tables['Purchase Order Items'].rows.filter(r=>r[5]==='=formula').length,200)
for(const actor of ['Reception','Secretary']){setActor(actor);eq(verifyProfile().total,157.75);fails(()=>rpc('governance'),/Access denied/);fails(()=>clinicVault(token,''),/Access denied/)}
setActor('Manager');eq(rpc('governance',{action:'Attach'}).rows.length>0,true);
fails(()=>clinicCall('','deviceFile',[id,file.ref]),/SESSION_EXPIRED/)
console.log(count,'passed');

