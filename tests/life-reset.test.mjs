import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../public/reset.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0].split("$('date').onchange")[0];
function sandbox(){
 const context=vm.createContext({crypto,structuredClone,URLSearchParams,location:{search:""},setInterval(){},document:{addEventListener(){}},window:{addEventListener(){}}});
 vm.runInContext(source,context);
 return expression=>vm.runInContext(expression,context);
}
test('Reset Sydney weeks and strength targets are independent at year boundaries',()=>{
 const run=sandbox();
 assert.equal(run("monday('2027-01-01')"),'2026-12-28');
 run('data.config.targets=[1800,2000,130,80,30];data.weeks["2026-12-28"]=[0,2,5]');
 assert.equal(run("target('2027-01-01')"),1800);
 assert.equal(run("target('2027-01-02')"),2000);
 assert.equal(run("target('2027-01-08')"),2000);
});
test('Reset rejects malformed schedules, dates, duplicate IDs and broken timer state',()=>{
 const run=sandbox();
 assert.ok(run('valid(data)'));
 for(const patch of ["{weeks:{'2026-12-21':[0,1,9]}}","{timer:{}}","{config:{...seed,pm:3}}","{log:{'2026-02-29':{checks:{},items:[]}}}","{log:{'2026-12-20':{checks:{},items:Array(2).fill({id:'1',kind:'Water',name:'Glass'})}}}"]){
 assert.equal(run('valid({...data,...'+patch+'})'),false)
 }
});
test('Reset stacks count elapsed time once even after pause',()=>{
 const run=sandbox();
 assert.equal(run("elapsed({label:'One, Two',ms:17500,start:0})"),17500)
});
test('Reset exports preserve unknown food values and zero separately',()=>{
 const run=sandbox();
 run("data.log[day]={checks:{},items:[{kind:'Snack',name:'Test',values:['0','','','',''],id:'x'}]}");
 assert.equal(run('valid(data)'),true);
 assert.equal(run('JSON.parse(JSON.stringify(data)).log[day].items[0].values[0]'),'0');
 assert.equal(run('JSON.parse(JSON.stringify(data)).log[day].items[0].values[1]'),'');
});

test('Meal totals scale metric units and preserve zero versus unknown',()=>{
 const run=sandbox()
 run("let recipe={servings:2,ingredients:[{itemId:'a',quantity:0.4,unit:'kg'}]},labels={a:{basis:100,unit:'g',values:['125','0','','10','2','1.25']}}")
 assert.equal(run("JSON.stringify(calculate(recipe,1,labels))"),'["250","0","","20","4","2.5"]')
 assert.ok(run("calculate(recipe,1,{}).every(v=>v==='')"))
 assert.ok(run("calculate(recipe,1,{a:{...labels.a,unit:'mL'}}).every(v=>v==='')"))
})
test('Groceries combine plans and subtract only available amounts',()=>{
 const run=sandbox()
 run(`let line={itemId:'a',quantity:500,unit:'mL'},lot={...line,id:'lot',quantity:1,unit:'L'}
 let kitchen={recipes:[{id:'r',servings:2,ingredients:[line]}],items:[{id:'a',name:'Milk'}],lots:[lot,{...lot,id:'bad',questionable:true},{...lot,id:'past',date:'2026-12-19'}],plans:[{status:'planned',allocations:[{lotId:'lot',quantity:0.6}]}]}
 let p={kind:'Plan meal',date:'2026-12-21',feedId:'r',portions:1,id:'a'}
 let result=shopping([p,{...p,id:'b'},{...p,id:'c'},{planId:'c'},{...p,id:'d',date:'2026-12-19'},{...p,id:'e',feedId:'gone'}],kitchen,'2026-12-20')`)
 assert.equal(run('result.rows[0].buy'),100)
 assert.equal(run('result.skipped'),1)
 assert.equal(run('result.rows[0].uses'),2)
})
test('Sets on the same date stay with their selected workout',()=>{
 const run=sandbox()
 assert.equal(run("setSummary('A','Row ×2',[{date:day,kind:'Set A'},{date:day,kind:'Set C'}])"),'1 / 2 logged')
})

test('Feed repeats across week boundaries without duplicate dates or lost portions',()=>{
 const run=sandbox()
 run("day='2026-12-31';let fixtureMeal={id:'a',name:'Bowl'}")
 assert.equal(run('repeatFeed(fixtureMeal,1.5,3)'),3)
 assert.equal(run('repeatFeed(fixtureMeal,2,3)'),0)
 assert.equal(run("get('2027-01-02').items[0].portions"),1.5)
 assert.throws(()=>run('repeatFeed(fixtureMeal,1,1.5)'))
 assert.equal(run('valid(data)'),true)
})

test('Wake planning includes commute, preparation and arrival margin',()=>{
 const run=sandbox()
 run("let profile={start:'09:00',wake:'07:00',travel:40,buffer:10,prep:55,days:['Mon']}")
 assert.ok(run('validMorning(profile)'))
 assert.equal(run("morningTimes(profile).leave"),'08:10')
 assert.equal(run("morningTimes(profile).spare"),15)
 assert.equal(run("morningTimes({...profile,travel:0}).leave"),'08:50')
 assert.equal(run("morningTimes({...profile,wake:'07:30'}).spare"),-15)
 assert.equal(run("validMorning({...profile,start:'25:00'})"),false)
 assert.equal(run("validMorning({...profile,days:[]})"),false)
 run('data.config.morning=profile')
 assert.equal(run("morningPlan('2026-12-20')"),'')
 assert.match(run("morningPlan('2026-12-21')"),/08:10 leave home/)
})

test('Reset validates an explicit account or device scope and rejects ambiguous access',()=>{
 const run=sandbox();
 assert.ok(run("verifiedAccess({mode:'device',configured:true})"));
 assert.ok(run("verifiedAccess({mode:'account',userId:'test',revision:1,data:{user_preferences:[]}})"));
 assert.equal(run("Boolean(verifiedAccess({mode:'account',revision:1,data:{user_preferences:[]}}))"),false);
 assert.equal(run("Boolean(verifiedAccess({mode:'unknown'}))"),false);
});
test('Reset credits a completed routine and stacked activity once against their original date',()=>{
 const run=sandbox();
 run("day='2026-12-29';data.log['2026-12-28']={checks:{'am / Water':'✓'},items:[{kind:'Activity',name:'Stretching, Meditation',seconds:90,id:'activity'}]};awardCredits('2026-12-28');awardCredits('2026-12-28')");
 assert.equal(run("Object.keys(data.xp).length"),2);
 assert.equal(run("data.xp['2026-12-28-recovery'].points"),5);
 assert.equal(run("data.xp['2026-12-29-recovery']"),undefined);
});

test('Training goals preserve unknown baselines and validate history in the existing envelope',()=>{
 const run=sandbox()
 run(`data.config.liftGoals=[{id:'g1',name:'Push-ups',unit:'reps',direction:'Increase',target:20,baseline:null,due:'',setup:'',history:[]}]`)
 assert.equal(run('valid(data)'),true)
 assert.equal(run('liftGoalProgress(data.config.liftGoals[0]).latest'),null)
 assert.equal(run('liftGoalProgress(data.config.liftGoals[0]).fraction'),null)
 run(`data.config.liftGoals[0].history=[{day:'2026-12-29',value:12}]`)
 assert.equal(run('liftGoalProgress(data.config.liftGoals[0]).latest'),12)
 assert.equal(run('liftGoalProgress(data.config.liftGoals[0]).fraction'),null)
 assert.equal(run('JSON.parse(JSON.stringify(data)).config.liftGoals[0].history[0].value'),12)
 assert.equal(run('valid(data)'),true)
 run(`data.config.liftGoals[0].history.push({day:'2026-02-29',value:5})`)
 assert.equal(run('valid(data)'),false)
})
test('Training goals calculate increases and decreasing assistance without inventing values',()=>{
 const run=sandbox()
 run(`let g={baseline:4,target:20,direction:'Increase',history:[{day:'2026-12-29',value:12}]}`)
 assert.equal(run('liftGoalProgress(g).fraction'),0.5)
 assert.equal(run('liftGoalProgress({...g,history:[{value:20}]}).achieved'),true)
 assert.equal(run("liftGoalProgress({baseline:30,target:0,direction:'Decrease',history:[{value:15}]}).fraction"),0.5)
 assert.equal(run("liftGoalProgress({baseline:30,target:0,direction:'Decrease',history:[{value:0}]}).achieved"),true)
 assert.equal(run("liftGoalProgress({baseline:10,target:0,direction:'Increase',history:[]}).fraction"),null)
 assert.equal(run("liftGoalProgress({baseline:0,target:20,direction:'Increase',history:[{day:'2026-12-29',value:12},{day:'2026-12-01',value:6}]}).latest"),12)
})

test('Goal milestones retain backwards compatibility and reject invalid thresholds',()=>{
 const run=sandbox()
 run(`data.config.liftGoals=[{id:'g1',name:'Pull-up',unit:'kg assistance',direction:'Decrease',target:0,baseline:30,due:'',setup:'Machine A',history:[{day:'2026-12-29',value:20}],milestones:[25,10,0]}]`)
 assert.equal(run('valid(data)'),true)
 assert.equal(run("JSON.parse(JSON.stringify(data)).config.liftGoals[0].milestones[1]"),10)
 run('data.config.liftGoals[0].milestones=[5,5]')
 assert.equal(run('valid(data)'),false)
 run('data.config.liftGoals[0].milestones=[-1]')
 assert.equal(run('valid(data)'),false)
})

test('Milestones use recorded dates and acknowledge undated baselines',()=>{
 const run=sandbox()
 run(`let g={direction:'Decrease',baseline:30,history:[{day:'2026-12-29',value:9},{day:'2026-12-01',value:18}]}`)
 assert.equal(run('liftMilestoneStatus(g,25)'),'First recorded 2026-12-01')
 assert.equal(run('liftMilestoneStatus(g,35)'),'Reached at baseline · date not recorded')
 assert.equal(run('liftMilestoneStatus(g,0)'),'Not reached')
})

test('Goal milestone entry rejects blanks, duplicates and negative values',()=>{
 const run=sandbox()
 assert.equal(run("JSON.stringify(parseLiftMilestones('10, 15, 20'))"),'[10,15,20]')
 assert.equal(run("JSON.stringify(parseLiftMilestones(''))"),'[]')
 for(const value of ['10,,20','5,5','-1,5','bad'])assert.equal(run(`parseLiftMilestones(${JSON.stringify(value)})`),null)
})

test('Goal deletion requires an in-page confirmation and identifies the affected goal',()=>{
 const run=sandbox()
 run(`data.config.liftGoals=[{id:'g1',name:'Test goal',unit:'reps',direction:'Increase',target:20,baseline:null,due:'',setup:'',history:[]}]`)
 assert.match(run('liftGoals()'),/Delete goal · Test goal/)
 run("liftDeleteGoal='g1'")
 assert.match(run('liftGoals()'),/Delete this goal and its manual result history/)
 assert.match(run('liftGoals()'),/Confirm delete · Test goal/)
 assert.match(run('liftGoals()'),/Cancel delete · Test goal/)
})
