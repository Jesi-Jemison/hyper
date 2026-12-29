const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const base=new URL(process.env.HYPER_TEST_URL||'http://127.0.0.1:3100');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname),'Synthetic loopback only');
(async()=>{
 const {createEmptyWorkspace,validateWorkspace}=await import('../lib/local-core.mjs');
 const {questDay}=await import('../lib/side-quests.mjs');
 const today=questDay(Date.now()),tomorrow=questDay(Date.now()+86400000);
 let data=createEmptyWorkspace(),revision=1,fail=false;
 const deadline=new Date(Date.now()+3600000).toISOString();
 data.checklist=[{id:'a',title:'Synthetic priority',list:'quick',done:false,estimate:30,plannedFor:today},{id:'b',title:'Synthetic carry',list:'quick',done:false,estimate:20,plannedFor:today,deadline},{id:'c',title:'Synthetic leave',list:'quick',done:false,plannedFor:today},{id:'d',title:'Synthetic future',list:'quick',done:false,plannedFor:tomorrow}];
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:process.env.CHROMIUM_PATH?['--no-sandbox','--disable-dev-shm-usage','--no-proxy-server']:[]});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/workspace**',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.searchParams.has('assets'))return route.fulfill({json:[]});
   if(request.method()==='GET')return route.fulfill({json:{mode:'account',userId:'synthetic-review',email:'synthetic@example.test',revision,data}});
   const body=request.postDataJSON();assert.equal(body.action,'write');
   if(fail||body.revision!==revision)return route.fulfill({status:409,json:{error:'Synthetic revision conflict'}});
   data=validateWorkspace(body.data);revision++;return route.fulfill({json:{ok:true}});
  });
  await page.goto(base.href);await page.getByRole('button',{name:'Open Side Quests'}).click();
  let drawer=page.getByRole('dialog',{name:'Side Quests'});
  await drawer.getByText('Morning plan',{exact:true}).click();
  await drawer.getByRole('checkbox',{name:'Priority: Synthetic priority'}).check();
  await drawer.getByRole('checkbox',{name:'Priority: Synthetic carry'}).check();
  await drawer.getByRole('checkbox',{name:'Priority: Synthetic leave'}).check();
  assert.equal(await drawer.getByRole('checkbox',{name:'Priority: Synthetic future'}).count(),0);
  await drawer.getByRole('checkbox',{name:'Priority: Synthetic leave'}).uncheck();
  await drawer.getByLabel('Available focus time (minutes, optional)').fill('45');
  await drawer.getByLabel('Today’s intention (optional)').fill('Synthetic morning intention');
  fail=true;await drawer.getByRole('button',{name:'Save morning plan'}).click();
  await drawer.getByText('Plan not saved.',{exact:false}).waitFor();assert.equal(data.quest_settings.length,0);
  fail=false;await drawer.getByRole('button',{name:'Save morning plan'}).click();
  await drawer.getByRole('button',{name:'Edit morning plan'}).waitFor();
  assert.deepEqual(data.quest_settings[0].reviews[0].morning.priorityIds,['a','b']);
  await page.reload();await page.getByRole('button',{name:'Open Side Quests'}).click();
  drawer=page.getByRole('dialog',{name:'Side Quests'});
  await drawer.getByText('Morning plan',{exact:true}).click();await drawer.getByText('Synthetic morning intention',{exact:true}).waitFor();
  await drawer.getByRole('checkbox',{name:'Synthetic priority',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.sq-item input[type=checkbox]')?.checked===true);
  await drawer.getByText('End-of-day review',{exact:true}).click();
  await drawer.getByRole('checkbox',{name:'Carry forward: Synthetic carry'}).check();
  assert.equal(await drawer.getByRole('checkbox',{name:'Carry forward: Synthetic future'}).count(),0);
  await drawer.getByLabel('Reflection (optional)').fill('Synthetic evening reflection');
  await drawer.getByRole('button',{name:'Close day & carry 1 forward'}).click();
  await drawer.getByText('Synthetic evening reflection',{exact:true}).waitFor();
  const r=data.quest_settings[0].reviews[0];assert.equal(r.evening.completed,1);assert.equal(r.evening.prioritiesDone,1);assert.deepEqual(r.evening.rolledIds,['b']);
  assert.equal(data.checklist.find(i=>i.id==='b').plannedFor,tomorrow);assert.equal(data.checklist.find(i=>i.id==='b').deadline,deadline);assert.equal(data.checklist.find(i=>i.id==='c').plannedFor,today);
  await page.reload();await page.getByRole('button',{name:'Open Side Quests'}).click();drawer=page.getByRole('dialog',{name:'Side Quests'});
  await drawer.getByText('End-of-day review',{exact:true}).click();await drawer.getByText('Synthetic evening reflection',{exact:true}).waitFor();
  assert.equal(await drawer.getByRole('button',{name:/Close day/}).count(),0);
  for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:844});const dims=await drawer.evaluate(el=>({w:el.clientWidth,s:el.scrollWidth}));assert.ok(dims.s<=dims.w+1,JSON.stringify(dims));}
  assert.deepEqual(errors,[]);console.log('PASS: daily review conflict/retry, persisted morning selection, completion and selective rollover, unchanged deadlines, closed snapshot reload, responsive widths, no errors.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
