const {validateWorkspace}=require('../lib/local-core.mjs'),{sharedChecklist}=require('../lib/bullet-tasks.mjs')
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('public/reset.html','utf8').split('<script>')[1].split('</script>')[0];
let conflict=false;
const db={};
async function boot(user){
const elements={},document={body:{setAttribute(){}},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>elements[id]??={value:'',reportValidity:()=>true,style:{}}};
const ctx=vm.createContext({console,document,crypto:globalThis.crypto,window:{addEventListener(){}},URLSearchParams,location:{search:'?mode=train',protocol:'https:'},structuredClone,setInterval(){},fetch:async(url,opts)=>{
const a=db[user]??={mode:'account',userId:user,revision:1,data:{checklist:[],user_preferences:[{id:'test',bullet_connection:true,bullet_quick:true}]}};
if(opts?.body){const v=JSON.parse(opts.body);if(conflict||v.userId!==user||v.revision!==a.revision)return {ok:false,status:409};a.data=validateWorkspace(v.data);a.revision++}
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
const sa=await boot('heat')
await sa.run("change(()=>{data.liftHeat={day,rounds:[[100,1100],[2100,null]],before:[],during:[],readings:[]}})")
const restoredHeat=await boot('heat')
assert.equal(restoredHeat.run('heatTime(data.liftHeat,3100)'),2000)
assert.equal((await boot('other')).run('data.liftHeat'),undefined)
assert.equal(sa.run("targets(liftBook.find(g=>g[0]==='Booty Builder'))[0][0]"),'glutes')
let a=await boot('a')
for(let l of ['Total-body Takeover · Wed','Schwifty Strength · Flex','Garage Gains · Thu','Glute Dimension · Mon'])await a.click(l)
a.run("$('liftReps').value='15'")
await a.click('Log set')
a.run("$('liftReps').value='10';$('liftWeight').value='5'")
await a.click('Log set')
a=await boot('a')
assert.equal(a.run('allLogs().length'),2)
await a.click('Glute Dimension · Mon')
await a.click('Mark complete in Bullet · date and session only')
assert.equal(db.a.data.checklist.length,1)
await a.click('Microverse Express · Tue');await a.click('6 · Plank');await a.click('Start test')
a=await boot('a');a.run('data.holdTest.start-=2000')
await a.click('Stop test')
a.run("$('liftReps').value='2'")
await a.click('Log set')
assert.ok(a.run('allLogs().some(i=>i.seconds===2)'))
const shared=db.a.data
assert.deepEqual(Object.keys(sharedChecklist(shared.checklist,shared.user_preferences[0])[0]).sort(),['done','id','list','title'])
assert.equal(sharedChecklist(shared.checklist,{}).length,0)
for(const l of ['Glute Dimension · Mon','Total-body Takeover · Wed','Schwifty Strength · Flex','Microverse Express · Tue','Garage Gains · Thu']){
 const u=await boot(l)
 await u.click(l)
 const k=u.run('liftChoice'), expected=u.run("liftPlans['"+k+"'].reduce((n,x)=>n+x.n,0)")
 for(let i=0;i<expected;i++){
 u.run("$('liftReps').value='10';$('liftWeight').value='30';$('liftRir').value='2'")
 await u.click('Log set')
 }
 assert.ok(u.elements.main.innerHTML.includes('All planned sets logged.'))
 assert.equal(u.run('allLogs().length'),expected)
 if(k==='A')assert.deepEqual(Array.from(u.run('allLogs().slice(6,10).map(i=>i.exercise)')),['Abductor machine','Lateral raise','Abductor machine','Lateral raise'])
 if(k==='B'){
 await u.click('A · Assisted pull-up')
 u.run("$('liftWeight').value='15'")
 await u.click('Log set')
 assert.match(u.run('performance()'),/15 kg assisted/)
 }
 if(k==='E')assert.ok(u.run('allLogs().every(i=>!i.exercise.includes("plank")||i.seconds===10)'))
 await u.click('Undo last set')
}
a=await boot('b');assert.equal(a.run('allLogs().length'),0)
const z=await boot('progress')
z.run(`const firstLift=liftPlans.A[1],firstPull=liftPlans.B[1]
const example=(x,k,kg,n)=>Array.from({length:x.n},(_,i)=>({date:shift(day,-1),at:'t'+i,kind:'Set '+k,exercise:x.name,kg,reps:n,rir:2,setup:'m1'}))
const sample=example(firstLift,'A',20,10)
const tip=(items,setup='m1')=>liftCoach(firstLift,'A',items,setup,2.5).next`)
assert.equal(z.run('tip(sample)'),22.5)
assert.equal(z.run("tip([...sample,{...sample[0],date:day,modified:true}])"),undefined)
assert.equal(z.run("tip([...sample,{...sample[0],date:day}])"),undefined)
assert.equal(z.run("tip([...sample,{...sample[0],date:day,setup:'m2'}])"),22.5)
assert.match(z.run(`(()=>{const d=shift(day,-1);data.log[d]={checks:{},items:['m1','m2'].map((setup,i)=>({...sample[i],id:setup,setup,name:'Test'}))};const html=performance();delete data.log[d];return html})()`),/Booty Builder · m1.*Booty Builder · m2/)
const sides=z.run(`(()=>{const last=shift(day.slice(0,7)+'-01',-1);return liftSkills([[last,'L',42],[day,'L',26],[day,'R',19]].map(([date,side,seconds])=>({date,kind:'Baseline',exercise:'Side plank '+side,seconds})))})()`)
assert.match(sides,/Side plank L<\/b><p>Best 42s[^]*?42s · [0-9-]+ 26s/)
assert.match(sides,/Side plank R<\/b><p>Best 19s/)
assert.equal(z.run("tip(sample,'m2')"),undefined)
for(const override of ['{note:"pain"}','{modified:true}','{rir:null}','{rir:1}','{reps:9}','{kg:19}'])
 assert.equal(z.run('tip([...sample.slice(1),{...sample[0],...'+override+'}])'),undefined)
assert.equal(z.run("tip([...sample,{kind:'Readiness',name:'Rest',date:day}])"),undefined)
assert.equal(z.run("liftCoach(firstPull,'B',example(firstPull,'B',30,10),'m1',2.5).next"),27.5)
assert.ok(z.run("liftSkills([{kind:'Baseline',exercise:'Side plank L',seconds:33,date:day}]).includes('Best 33s')"))
assert.match(z.run("liftSkills([{kind:'Baseline',exercise:'Push-ups',reps:20,date:day}])"),/Best 20 reps · Goal reached/)
assert.ok(!z.run("liftSkills([{kind:'Set D',exercise:'Push-ups',reps:44,modified:true,date:day}]).includes('Best 44 reps')"))
await z.run("change(r=>r.items.push({kind:'Recovery',name:'EMS',seconds:600,id:'test-log',note:'<script>'}))")
await z.run(`change(()=>{data.config.liftGoals=[{id:'synthetic-goal',name:'Pull-up',unit:'kg assistance',direction:'Decrease',baseline:30,target:0,due:'',setup:'Machine A',history:[{day,value:20}]}]})`)
const reloaded=await boot('progress')
assert.equal(reloaded.run('data.config.liftGoals[0].history[0].value'),20)
assert.equal((await boot('b')).run('data.config.liftGoals'),undefined)
assert.ok(reloaded.elements.main.innerHTML.includes('EMS 10 min'))
assert.ok(reloaded.elements.main.innerHTML.includes('&lt;script&gt;'))
assert.equal(db.progress.data.checklist.length,0)
const kit=await boot('kitchen')
assert.equal(kit.run('guides.length'),14)
assert.equal(kit.run("movementPanel().split('<svg').length-1"),56)
await kit.click('Time Glute bridge')
assert.equal(kit.run('data.timer.limit'),120)
let pantry=await boot('pantry')
pantry.run("data.config.kitchenLists={notes:'sample',basics:['Item'],batch:['Dish'],defaults:['Test'],extras:['Example']}; view=4;render()")
await pantry.click('○ Item')
assert.ok(pantry.run("data.config.kitchenLists.picked.includes('Item')"))
const restore=await boot('pantry')
assert.ok(restore.run("pantryPanel().includes('✓ Item')"))
assert.ok(restore.run("valid(data)"))
assert.ok(!restore.run("(()=>{const d=structuredClone(data);d.config.kitchenLists.stock=[{}];return valid(d)})()"))
assert.ok(a.run(`Object.values(liftPlans).flat().every(x=>exerciseHelp(x,[], '').includes('<svg'))`))
assert.ok(a.run(`liftBook.every(g=>g.length===10 && !excludedMove(g.join(' ')) && !/NaN|undefined/.test(formCard(g)))`))
assert.ok(a.run(`['Dead bug','bird-dogs','Burpees'].every(excludedMove) && !excludedMove('Glute bridge')`))
assert.ok(a.run(`guidedLift().includes('Form guide') && guidedLift().includes('Exercise library')`))
assert.ok(a.run(`exerciseHelp(liftPlans.B[1],[40,20,10,5].map(kg=>({kg,date:day,kind:'Set B',exercise:'Assisted pull-up',assist:true,reps:5,modified:kg===5,setup:kg===10?'other':''})), '').includes('20 kg assistance')`))
console.log(a.run("liftBook.length+' guides, '+new Set(Object.values(liftPlans).flat().map(x=>guideKey(x.name))).size+' programmed movements'"))
conflict=true;a.run("$('liftReps').value='10'");await a.click('Log set')
assert.equal(a.run('allLogs().length'),0)
assert.ok(a.run('reloadRequired'))
console.log('PASS')
})()
