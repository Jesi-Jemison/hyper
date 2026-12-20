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
