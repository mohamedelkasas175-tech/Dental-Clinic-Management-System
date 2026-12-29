eq(source,'src');
for(const k of ['CLINIC_APPROVAL','CLINIC_PROJECT_ID','CLINIC_BOOK_ID','CLINIC_WEB_APP_URL','CLINIC_AUTH_V2','CLINIC_PEPPER_V2']){
 const x={...props};delete x[k];fails(()=>clinicReleaseConfig_(x,ScriptApp.getScriptId()),/not configured/);
}
fails(()=>clinicReleaseConfig_({...props,CLINIC_WEB_APP_URL:props.CLINIC_WEB_APP_URL.replace('exec','dev')},ScriptApp.getScriptId()),/not configured/);
fails(()=>clinicReleaseConfig_(props,'other-project'),/not configured/);
fails(()=>clinicReleaseConfig_({...props,CLINIC_AUTH_V2:'{}'},ScriptApp.getScriptId()),/not configured/);
eq(release_.url,props.CLINIC_WEB_APP_URL);
eq(!!confirmClinicBook_(ss),true);
fails(()=>confirmClinicBook_({...ss,getId:()=>''}),/mismatch/);
fails(()=>confirmClinicBook_({...ss,getName:()=>'SYNTHETIC TEST DATABASE'}),/mismatch/);
for(const k of Object.keys(tables))fails(()=>confirmClinicBook_({...ss,getSheetByName:s=>s===k?null:tables[s]}),/mismatch/);
eq(/TEST_SPREADSHEET_ID|__DEV_LINK__|TEST DEV|SYNTHETIC TEST DATABASE/.test(backend+html),false);
eq(web.includes("deviceBase=res.deviceUrl||''"),true);
eq(web.includes("deviceBase='';signedUser=sessionToken=''"),true);
eq(backend.includes('deviceUrl:release_.url'),true);
for(const k of ["getMaterialFormOptions", "getPurchaseOrderFormOptions", "getEquipment", "getEquipmentFormOptions", "getMaintenanceFormOptions", "getMaintenanceRequestById", "getEquipmentById", "getUsers", "getUserFormOptions", "getUserById", "getSettings", "getMaterialById", "getMaintenanceRequests", "getDashboardStats", "getEquipmentPage", "getMaterials", "getPurchaseOrderDetails", "getPurchaseOrders"])eq(typeof readCalls_[k],'function');
for(const k of ["addMaterial", "addEquipment", "saveMaintenanceRequest", "updateMaintenanceRequest", "updateEquipment", "addUser", "updateUser", "addSettingItem", "deleteSettingItem", "updateMaterial", "deleteMaterial", "deactivateMaterial", "savePurchaseOrder"])eq(typeof writeCalls_[k],'function');
console.log(count,'release guard and backwards compatibility assertions passed');
