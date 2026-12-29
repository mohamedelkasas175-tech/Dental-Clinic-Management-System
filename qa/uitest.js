
const vm=require('node:vm');
const front=fs.readFileSync('inventory-client.js','utf8');
const nodes={},stub=()=>({style:{},dataset:{},value:'',isConnected:true,classList:{add(){},remove(){}},after(){},append(){},focus(){},scrollIntoView(){},onclick(){},addEventListener(){},getContext(){return {fillRect(){}}},setAttribute(){},removeAttribute(){},replaceChildren(){this.innerHTML=''},querySelector(x){return nodes[x]??=stub()}});
const doc={addEventListener(){},querySelectorAll(){return []},querySelector:stub,createElement:stub,getElementById(n){return nodes[n]??=stub()},head:{append(){}}};
const api={window:{addEventListener(){}},document:doc,console,URL,Intl,setTimeout,clearTimeout,crypto,FormData:class {constructor(f){return Object.entries(f.model||{qty:'',batch:''})}},send:useApp,item:get('M1'),directory:supplies(),summary:stock()};
const run=s=>vm.runInNewContext(s,api);
run(front+`
sessionToken='fixture';let lastNotice='';clinicNotice=t=>lastNotice=t;
clinicAsk=async()=>true;execBadge=()=>{};rpcBridge=()=>{let ok,bad;return new Proxy({},{get(o,k,chain){return (...a)=>{
 if(k==='withSuccessHandler'){ok=a[0];return chain}if(k==='withFailureHandler'){bad=a[0];return chain}
 try{ok(send(k,...a))}catch(e){bad(e)}
}}})};
`);
const html=s=>run(s),match=(s,part)=>eq(html(s).includes(part),true);
for(const [type,part] of [['Assign','Assign opening stock'],['Receive','Supplier · optional'],['Issue','Automatic'],['Discard','Reason'],['Count','Actual count']])match("stkForm(item,'"+type+"')",part);
match("stkForm(item,'Count')",'min="0"');eq(html("stkForm(item,'Receive')").includes('Example Distribution'),false);
match("stkForm(item,'Receive')",'Supplier · optional');match("stkForm(item,'Receive')",'No supplier');
eq(run("stkFilter(summary.items[0],{view:'All',q:'L-A'})"),true);
eq(run("!!stkFilter(summary.items[0],{view:'Low',q:''})"),false);
eq(run("!!stkFilter(summary.items[1],{view:'Reorder',q:''})"),true);
eq(run("!!stkFilter(summary.items[2],{view:'Active',q:''})"),false);
eq(run("!!stkFilter(summary.items[2],{view:'All',category:'Other',q:''})"),false);
match('stkChart(item)','Monthly consumption');eq((html('stkChart(item)').match(/class="stk-bar"/g)||[]).length,6);
match('stkHistory(item,1)','Show older movements');match('stkHistory(item,100)','Opening balance');
match('stkBatches(item)','L-A');
match("stkBatches({...item,lots:[{code:'OPENING',qty:4}]})",'Undated');
match("stkForm({...item,lots:[{code:'OPENING',qty:4}]},'Issue')",'OPENING');
eq(run("stkForm({...item,lots:[{code:'OLD',days:-2,qty:3}]},'Issue').includes('OLD')"),false);
match('stkSupplierForm(directory,directory.list[1])','ext. 101');
eq(html("stkSupplierForm(directory,{...directory.list[0],name:'<script>bad</script>'})").includes('<script>'),false);
eq(html("stkHistory({...item,history:[{...item.history[0],note:'<img onerror=bad>'}]},30)").includes('<img'),false);
eq(run("stkRequest()!==stkRequest()"),true);
const click=(k,id='')=>nodes.stkRoot.onclick({target:{closest:()=>({dataset:{stk:k,key:id}})}}),tick=()=>new Promise(r=>setImmediate(r));
for (let id of ['stkQuery','stkView','stkCategory','stkFind','stkStatus']) doc.getElementById(id);
const f=doc.getElementById('stkForm');f.elements={qty:{},batch:stub()};f.reportValidity=()=>true;
const sf=doc.getElementById('stkSupplier');sf.elements={namedItem:stub};
const submit={preventDefault(){}};
const completedUI=(async()=>{
 await run('showStock()');
 eq(nodes.stkRoot.innerHTML.includes('Stock control'),true);eq(nodes.stkRows.innerHTML.includes('Gloves'),true);
 nodes.stkQuery.value='l-a';nodes.stkView.value='All';nodes.stkRoot.oninput();
 eq(nodes.stkRows.innerHTML.includes('Gloves'),false);eq(nodes.stkRows.innerHTML.includes('Masks'),true);
 await run("openStockCard('M2')");
 eq(nodes.stkRoot.innerHTML.includes('Prepare order'),true);
 click('Receive');eq(nodes.stkMove.innerHTML.includes('Batch code'),true);
 f.model={qty:'3',batch:'MOCK',note:'QA',supplier:'S1',expiry:iso(5)};f.oninput();
 eq(nodes['.stk-result'].textContent.includes('5 → 8'),true);
 f.onsubmit(submit);f.onsubmit(submit);await tick();
 eq(get('M2').balance,8);eq(get('M2').history.filter(h=>h.parts[0].code==='MOCK').length,1);
 click('Issue');f.model={qty:'1',batch:'',ref:'',note:''};f.oninput();f.onsubmit(submit);await tick();
 eq(get('M2').balance,7);eq(get('M2').history[0].parts[0].code,'MOCK');
 click('Count','MOCK');f.model={qty:'0',batch:'MOCK',note:'Physical count'};f.oninput();f.onsubmit(submit);await tick();
 eq(get('M2').balance,5);
 run("execOpen('Expiry','M1')");await tick();eq(nodes.stkRoot.innerHTML.includes('Masks'),true);
 await run('showSuppliers()');nodes.stkStatus.value='All';nodes.stkStatus.onchange();
 eq(nodes.stkSuppliers.innerHTML.includes('Example Distribution'),true);click('edit');
 sf.model={name:'Clinic demo supplier',f0:'ABC',f1:'ext. 102',f2:'',f3:'',f4:'',f5:'',status:'Active'};
 await sf.onsubmit(submit);await tick();eq(opts().suppliers.at(-1).name,'Clinic demo supplier');
 nodes.stkFind.value='clinic demo';nodes.stkFind.oninput();
 eq(nodes.stkSuppliers.innerHTML.includes('Clinic demo supplier'),true);
 eq(nodes.stkSuppliers.innerHTML.includes('Example Distribution'),false);
 console.log(count,'total stock and UI assertions passed')
})().catch(e=>{console.error(e);process.exitCode=1})

