// Node 22+ • no network calls. Runs on the enclosed source files only.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const source='src';
const code=fs.readFileSync(path.join(root,source,'Code.gs'),'utf8');
const html=fs.readFileSync(path.join(root,source,'Index.html'),'utf8');
const web=html.split('  <script>')[1].split('</script>')[0];
new vm.Script(code);new vm.Script(web);
const read=f=>fs.readFileSync(path.join(__dirname,f+'.js'),'utf8');
const suites=[['verify','extra','more'],['stocktests','deep','uitest'],['perf'],['controls'],['scenarios'],['screen','switch'],['fit'],['login-speed'],['dashboard-ui'],['isolation'],['recovery'],['privacy'],['auth-v2']];
suites.push(['binding']);
(async()=>{let total=0;
for(const tests of suites){
 const s=[read('mock'),read('release-mock'),code,...tests.map(read),tests.includes('auth-v2')?'integration':tests.includes('privacy')?'checkPrivacy':tests.includes('uitest')?'completedUI.then(()=>count)':'count'].join('\n');
 const ctx={require:k=>k==='fs'?{readFileSync:()=>web}:require(k),console,Buffer,URL,setImmediate,clearTimeout,setTimeout,process,TextEncoder,source,web,html,backend:code};
 total+=await vm.runInNewContext(s,ctx,{filename:tests.join('-')+'.js'})
}
console.log('TOTAL assertions:',total,'on',source);


})().catch(e=>{console.error(e);process.exitCode=1});
