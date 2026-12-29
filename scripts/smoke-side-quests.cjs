const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const base=new URL(process.env.HYPER_TEST_URL||'http://127.0.0.1:3100');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname),'Synthetic loopback only');
(async()=>{
 const {createEmptyWorkspace,validateWorkspace}=await import('../lib/local-core.mjs');
 const {defaults,questDay}=await import('../lib/side-quests.mjs');
 let data=createEmptyWorkspace(),revision=1,fail=true;
 const completedAt=new Date(Date.now()-8*86400000).toISOString(),end=Date.now()-60000;
 data.checklist.push({id:'old-repeat',title:'Synthetic daily',list:'quick',done:true,repeat:'daily',completedAt,subtasks:[{id:'step',title:'Synthetic step',done:true}]});
 data.quest_settings=[{...defaults(),timer:{id:'expired',kind:'focus',duration:25,remaining:1500000,endsAt:end}}];
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:process.env.CHROMIUM_PATH?['--no-sandbox','--disable-dev-shm-usage','--no-proxy-server']:[]});
 try {
 const ctx=await browser.newContext({viewport:{width:390,height:844}}),page=await ctx.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/workspace**',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.searchParams.has('assets'))return route.fulfill({json:[]});
  if(request.method()==='GET')return route.fulfill({json:{mode:'account',userId:'synthetic',email:'synthetic@example.test',revision,data}});
  const body=request.postDataJSON();
  assert.equal(body.action,'write');
  if(fail||body.revision!==revision)return route.fulfill({status:409,json:{error:'Synthetic conflict'}});
  data=validateWorkspace(body.data);revision++;return route.fulfill({json:{ok:true}});
 });
 await page.goto(base.href);
 await page.getByRole('button',{name:'Open Side Quests'}).click();
 const drawer=page.getByRole('dialog',{name:'Side Quests'});
 await drawer.getByRole('button',{name:'Retry pending updates'}).waitFor();
 assert.equal(data.checklist.length,1);
 fail=false;
 await drawer.getByRole('button',{name:'Retry pending updates'}).click();
 await drawer.getByRole('button',{name:'Show earlier completed (1)'}).waitFor();
 assert.equal(data.checklist.length,2);assert.equal(data.quest_settings[0].history.length,1);
 assert.equal(data.quest_settings[0].history[0].completedAt,new Date(end).toISOString());
 assert.equal(data.quest_settings[0].timer,null);assert.equal(data.checklist[1].subtasks[0].done,false);
 await drawer.getByRole('button',{name:'Edit Synthetic daily'}).click();
 await drawer.getByLabel('Repeat after completion').selectOption('weekly');
 await drawer.getByRole('button',{name:'Save changes'}).click();
 await drawer.getByText('Repeats weekly',{exact:true}).waitFor();
 assert.equal(data.checklist[1].repeat,'weekly');
 await drawer.getByRole('button',{name:'Show earlier completed (1)'}).click();
 assert.equal(await drawer.getByRole('checkbox',{name:'Synthetic daily',exact:true}).count(),2);
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:844});
  const dims=await drawer.evaluate(el=>({w:el.clientWidth,s:el.scrollWidth}));
  assert.ok(dims.s<=dims.w+1,JSON.stringify(dims));
 }
 await page.reload();
 await page.getByRole('button',{name:'Open Side Quests'}).click();
 await drawer.getByText('Repeats weekly',{exact:true}).waitFor();
 assert.equal(data.checklist.length,2);assert.equal(data.quest_settings[0].history.length,1);
 // Test planned dates/rollover separately from deadlines and direct task focus.
 await drawer.getByRole('button',{name:'Tomorrow',exact:true}).click();
 const tomorrow=questDay(Date.now()+86400000),today=questDay(Date.now());
 await drawer.getByText('Plan: '+tomorrow,{exact:true}).waitFor();
 await drawer.getByRole('button',{name:/Upcoming · 1/}).click();
 await drawer.getByRole('checkbox',{name:'Synthetic daily',exact:true}).waitFor();
 await drawer.getByRole('button',{name:'Today',exact:true}).click();
 await drawer.getByText('Nothing here yet. Add an item or tap a preset.').waitFor();
 await drawer.getByRole('button',{name:/Today · 1/}).click();
 await drawer.getByRole('button',{name:'Edit Synthetic daily'}).click();
 const yesterday=questDay(Date.now()-86400000);
 await drawer.getByLabel('Plan date').fill(yesterday);
 await drawer.getByRole('button',{name:'Save changes'}).click();
 await drawer.getByRole('button',{name:'Move missed plans to today'}).waitFor();
 await drawer.getByRole('button',{name:'Move missed plans to today'}).click();
 await drawer.getByText('Plan: '+today,{exact:true}).waitFor();
 const id=data.checklist[1].id;
 await drawer.getByRole('button',{name:'Start focus for Synthetic daily'}).click();
 await page.waitForFunction(()=>document.querySelector('.sq-launch strong')?.textContent.includes(':'));
 assert.equal(data.quest_settings[0].timer.taskId,id);
 // Advance only the intercepted synthetic backend timer, then reload.
 data.quest_settings[0].timer.endsAt=Date.now()-1000;revision++;
 await page.reload();await page.getByRole('button',{name:'Open Side Quests'}).click();
 await drawer.getByText('25m focus',{exact:true}).waitFor();
 assert.equal(data.quest_settings[0].history.filter(h=>h.taskId===id).length,1);
 await drawer.getByText('Manage quick-add buttons',{exact:true}).click();
 await drawer.getByRole('button',{name:'Load routine',exact:true}).click();
 await drawer.getByRole('checkbox',{name:'Laundry',exact:true}).waitFor();
 const n=data.checklist.length;
 await drawer.getByRole('button',{name:'Load routine',exact:true}).click();
 await drawer.getByRole('button',{name:'Load routine',exact:true}).waitFor({state:'visible'});
 assert.equal(data.checklist.length,n);
 assert.deepEqual(errors,[]);
 console.log('Side Quests smoke passed: conflict/retry, repeat + timer reconciliation, edit, historical visibility, reload, 320/390/768/1440 widths, planning filters, rollover, linked focus and routine dedupe, no page errors.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
