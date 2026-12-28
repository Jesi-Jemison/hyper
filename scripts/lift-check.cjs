const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('public/reset.html','utf8').split('<script>')[1].split('</script>')[0];
let conflict=false;
const db={};
async function boot(user){
const elements={},document={body:{setAttribute(){}},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>elements[id]??={value:'',reportValidity:()=>true,style:{}}};
const ctx=vm.createContext({console,document,crypto:globalThis.crypto,window:{addEventListener(){}},URLSearchParams,location:{search:'?mode=train',protocol:'https:'},structuredClone,setInterval(){},fetch:async(url,opts)=>{
const a=db[user]??={mode:'account',userId:user,revision:1,data:{checklist:[],user_preferences:[{bullet_connection:true,bullet_quick:true}]}};
if(opts?.body){const v=JSON.parse(opts.body);if(conflict||v.userId!==user||v.revision!==a.revision)return {ok:false,status:409};a.data=v.data;a.revision++}
return {ok:true,json:async()=>structuredClone(a)}
}})
const run=s=>vm.runInContext(s,ctx)
await run(source.replace(/openApp\(\)\s*$/,';openApp()'))
assert.ok(run('ready'),elements.msg.textContent)
async function click(label){
const html=elements.main.innerHTML
const m=[...html.matchAll(/onclick="run\((\d+)\)">([^<]*)</g)].find(m=>m[2]===label)
assert.ok(m,label+' '+html.slice(0,170))
run('run('+m[1]+')');await new Promise(r=>setImmediate(r))
}
return {run,click,elements}
}
;(async()=>{
let a=await boot('a')
for(let l of ['B · Wed','C · Flex','E · Thu','A · Mon'])await a.click(l)
a.run("$('liftReps').value='15'")
await a.click('Save set')
a.run("$('liftReps').value='10';$('liftWeight').value='5'")
await a.click('Save set')
a=await boot('a')
assert.equal(a.run('allLogs().length'),2)
await a.click('A · Mon')
await a.click('Mark complete in Bullet · date and session only')
assert.equal(db.a.data.checklist.length,1)
await a.click('D · Tue');await a.click('6 · Plank');await a.click('Start test')
a=await boot('a');a.run('data.holdTest.start-=2000')
await a.click('Stop test')
a.run("$('liftReps').value='2'")
await a.click('Save set')
assert.ok(a.run('allLogs().some(i=>i.seconds===2)'))
a=await boot('b');assert.equal(a.run('allLogs().length'),0)
conflict=true;a.run("$('liftReps').value='10'");await a.click('Save set')
assert.equal(a.run('allLogs().length'),0)
assert.ok(a.run('reloadRequired'))
console.log('PASS')
})()
