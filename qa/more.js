
const entry={name:'New device test',department:'Ortho',status:'Active',amount:1,equipmentType:'Device'};
const created=rpc('addEquipment',entry);eq(created.equipmentId,'EQ-062');
eq(rpc('getEquipmentPage',{search:'New device test'}).rows[0].id,'EQ-062');
eq(rpc('assetProfile','EQ-062').files.length,0);
const service=rpc('saveMaintenanceRequest',{equipmentId:created.equipmentId,reportedBy:'U1',department:'Ortho',problem:'Calibration test',priority:'High',status:'Reported'});
eq(service.requestId,'MR-003');
eq(rpc('assetProfile','EQ-062').history.map(r=>r.id),['MR-003']);
rpc('updateMaintenanceRequest',{id:'MR-003',cost:125,status:'Reported',actionTaken:'Inspection',assignedTo:'U1'});
eq(rpc('assetProfile','EQ-062').total,125);
eq(rpc('assetProfile','EQ-062').files.length,0);
fails(()=>rpc('updateEquipment',{...entry,id:'EQ-062',name:' '}),/name is required/);
fails(()=>rpc('updateEquipment',{...entry,id:'EQ-062',purchaseDate:'2026-02-22',warrantyExpiry:'2026-02-21'}),/earlier/);
fails(()=>rpc('updateMaintenanceRequest',{id:'MR-003',status:'Reported',cost:-1}),/non-negative/);
eq(rpc('assetProfile','EQ-062').total,125);
for(const actor of ['Manager','Reception','Secretary']){
  setActor(actor);const it=rpc('assetProfile','EQ-062')
  eq(it.history[0].technician,'Test User');
  eq(rpc('serviceAgenda').list.length,62);
  eq(rpc('maintenanceEditor','MR-003').record.cost,125);
}
context.opts=rpc('getEquipmentFormOptions');context.mopts=rpc('getMaintenanceFormOptions');context.dv=rpc('assetProfile','EQ-062');context.mr=rpc('getMaintenanceRequestById','MR-003')
vm.runInNewContext('renderEquipmentForm(opts);renderMaintenanceForm(mopts);renderUpdateEquipmentForm(dv.device,opts);renderUpdateMaintenanceForm(mr,mopts);renderAsset(holder,dv)',context)
for(const key of ['equipmentFormFields','maintenanceFormFields','equipmentTable','updateMaintenanceFields']){
 const html=elements[key].innerHTML;
 eq(typeof html,'string');eq(/type="file"/.test(html),false);eq(html.includes('Save'),true)
}
eq(context.holder.innerHTML.includes('Save schedule'),true);eq(context.holder.innerHTML.includes('Not scheduled'),true);
eq(context.holder.innerHTML.includes('type="file" accept='),true);
eq(/type="file"[^>]+required/i.test(context.holder.innerHTML),false)
const fsize=2097152, payload=Buffer.concat([Buffer.from('%PDF-1.4'),crypto.randomBytes(fsize-8)]).toString('base64')
const exact=up({data:payload,ref:''});
eq(rpc('deviceFile',id,exact.ref).data===payload,true);
fails(()=>up({data:Buffer.alloc(fsize+1).toString('base64')}),/PDF|MB/);
const agenda=rpc('serviceAgenda');eq(agenda.list[0].plan.enabled,true)
console.log(count,'passed including add device and maintenance without attachments, service histories, filters, 2MB file, optional inputs and edit form output');

