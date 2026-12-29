
const fs=require('fs'),crypto=require('crypto'),assert=require('node:assert/strict');let count=0;
function eq(x,y){assert.deepEqual(x,y);count++}function fails(f,r){assert.throws(f,r);count++}
const props={TEST_SPREADSHEET_ID:'fixture'},PropertiesService={getScriptProperties:()=>({getProperty:k=>props[k],getProperties:()=>props,setProperty:(k,v)=>props[k]=v,deleteProperty:k=>delete props[k]})};
const cache=new Map();const CacheService={getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})}
const Utilities={getUuid:()=>crypto.randomUUID(),formatDate:d=>d.toISOString().slice(0,10),base64Encode:b=>b.toString('base64'),base64Decode:s=>Buffer.from(s,'base64'),base64EncodeWebSafe:b=>b.toString('base64url'),computeDigest:(_,s)=>crypto.createHash('sha256').update(s).digest(),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1}}
const LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})}
class Sheet{
 appendRow(v){this.rows.push(v)}insertRowsAfter(){}deleteRow(i){this.rows.splice(i-1,1)}
 constructor(name,rows=[]){this.name=name;this.rows=[[],...rows]}
 getName(){return this.name}
 getLastRow(){return this.rows.length}
 getMaxRows(){return 101}
 getMaxColumns(){return 26}
 getDataRange(){return this.getRange(1,1,this.getLastRow(),14)}
 setFrozenRows(){}setColumnWidth(){}insertColumnsAfter(){}
 getRange(y,x,h=1,w=1){
 const a=this.rows,read=(f)=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>f(a[y-1+i]?.[x-1+j]??'')));
 return {setValue(v){return this.setValues([[v]])},getValues:()=>read(x=>x),getDisplayValues:()=>read(x=>String(x)),getFormulas:()=>read(x=>String(x).startsWith('=')?x:''),setNumberFormat(){return this},setFontWeight(){return this},setBackground(){return this},setFontColor(){return this},clearContent(){this.setValues(read(()=>''))},setValues(v){for(let i=0;i<h;i++){let row=a[y-1+i]??=[];for(let j=0;j<w;j++)row[x-1+j]=v[i][j]}return this}}
 }
}
const tables={},add=(n,r)=>tables[n]=new Sheet(n,r)
const ss={getName:()=> 'Clinic Management System - SYNTHETIC TEST DATABASE',getSpreadsheetTimeZone:()=> 'Africa/Cairo',getSheetByName:n=>tables[n],insertSheet:n=>add(n)}
const SpreadsheetApp={openById:()=>ss,flush(){}}
const iso=(offset=0)=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10)
add('Equipment',Array.from({length:61},(_,i)=>['EQ-'+String(i+1).padStart(3,'0'),'D'+i,'cat','','','','Ortho','','',i<=4?iso([-1,0,7,30,31][i]):'','Active','','Instrument',1]))
add('Maintenance Requests',[['MR-001','EQ-001','U1','Ortho',iso(),'issue','High','U1','Reported','action','',42],['MR-002','EQ-001','U1','Ortho',iso(),'issue','High','U1','Cancelled','action','',100]])
add('Setting',[['Ortho','Supplies','box','Draft','Reported','High','Active','Manager','Active']])
add('Materials',[['M1','Masks','Supplies','box',0,1,'','','Active'],['M2','Gloves','Supplies','box',5,5,'','','Active']])
add('Users',[['U1','Test User','Manager','','','','Active']]);add('Suppliers',[['S1','Supplier','','','','','','','Active']])
for(const [name,idx] of [['Purchase orders',8],['Purchase Order Items',5]])add(name,Array.from({length:100},()=>{const v=[];v[idx]='=formula';return v}))

const Session={getScriptTimeZone:()=> 'Africa/Cairo'};

const mk=()=>crypto.randomBytes(32).toString('base64');
const mockConfig=environment=>JSON.stringify({v:2,env:environment,seed:crypto.randomBytes(24).toString('hex'),
 accounts:{Manager:{login:mk(),view:mk()},Reception:{login:mk()},Secretary:{login:mk()}},
 vault:{salt:crypto.randomBytes(24).toString('base64'),iv:crypto.randomBytes(12).toString('base64'),blob:crypto.randomBytes(128).toString('base64')}});
props.CLINIC_TEST_AUTH_V2=mockConfig('test');props.CLINIC_TEST_PEPPER_V2=mk();
Utilities.computeHmacSha256Signature=(data,key)=>crypto.createHmac('sha256',key).update(data).digest();
function qaProof(n,p,area='login'){
 return crypto.pbkdf2Sync(p,'Clinic-v2:'+authConfig_.seed+':'+area+':'+n.toLowerCase(),600000,32,'sha256').toString('base64')
}
function qaAccount(name,pw){
 const make=scope=>crypto.createHmac('sha256',authConfig_.pepper).update(name+':'+scope+':'+qaProof(name,pw,scope)).digest('base64');
 return name==='Manager'?{login:make('login'),view:make('view')}:{login:make('login')}
}
