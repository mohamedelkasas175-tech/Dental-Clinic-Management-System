
const changed={...before.device,id,name:'Device revised'};
rpc('updateEquipment',changed);
eq(rpc('getEquipmentPage',{search:'Device revised'}).total,1);
eq(rpc('getEquipmentPage',{search:'Device revised'}).source,'index');
eq(rpc('getEquipmentPage',{fresh:true}).source,'sheet');
rpc('updateEquipment',before.device);
eq(rpc('getEquipmentPage',{search:'Device revised'}).total,0);
eq(verifyProfile().device.name,'D0');
eq(rpc('getEquipmentPage',{page:4,pageSize:30}).page,3);
eq(rpc('getEquipmentPage',{status:'Missing',pageSize:30}).rows.length,0);
eq(rpc('getEquipmentPage',{department:'Ortho',type:'Instrument'}).total,61);
const cal=verifyProfile();let ver2=cal.plan.version;
for(let delta of [31,30,5,0,-2]){
 const v=save({version:ver2,next:iso(delta)});ver2=v.ref;
 eq(rpc('getExecutiveNotifications',{type:'Service'}).total,delta>30?0:1);
 eq(rpc('getExecutiveNotifications',{type:'Service',severity:'Critical'}).total,delta>0?0:1)
}
save({action:'Complete',version:ver2,done:iso(),work:'cleaning'});
eq(verifyProfile().total,157.75);eq(verifyProfile().history.length,4)
const frontend=fs.readFileSync('client-check.js','utf8');
const elStub=()=>({style:{},dataset:{},after(){},append(){},focus(){},onclick(){},addEventListener(){},getContext(){return {fillRect(){}}}});
const elements={}; const document={addEventListener(){},querySelector:elStub,createElement:elStub,getElementById(n){return elements[n]??=elStub()},head:{append(){}}};
const context={window:{addEventListener(){}},document,console,fixture:verifyProfile(),holder:{},URL,Intl,setTimeout,clearTimeout};
const vm=require('node:vm');
vm.runInNewContext(frontend+'\nrenderAsset(holder,fixture);',context);
eq(context.holder.innerHTML.includes('Record service'),true);
eq(context.holder.innerHTML.includes('EGP 157.75'),true);
eq(context.holder.innerHTML.includes('Optional file'),true);
eq(context.holder.innerHTML.includes('Device information'),true);
eq(context.holder.innerHTML.includes('MR-001'),true);
eq(context.holder.innerHTML.includes('receipt.pdf'),true);
eq(context.holder.innerHTML.includes('Work performed'),true);
eq(context.holder.innerHTML.includes('required type="file"'),false);
eq(context.holder.innerHTML.includes('Save QR label'),true);
console.log(count,'all passed incl. UI and cache checks')

