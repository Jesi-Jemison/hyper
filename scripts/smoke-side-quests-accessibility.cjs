const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const axePath=require.resolve(process.env.AXE_MODULE||'axe-core/axe.min.js');
const base=new URL(process.env.HYPER_TEST_URL||'http://127.0.0.1:3100');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname),'Synthetic loopback only');
const diagnostic=process.env.HYPER_A11Y_REPORT_ONLY==='1';
const failures=[];
function check(condition,message,detail=''){if(!condition){failures.push(message);console.log('FAIL:',message,detail)}}
(async()=>{
 const {createEmptyWorkspace,validateWorkspace}=await import('../lib/local-core.mjs');
 const {defaults,questDay}=await import('../lib/side-quests.mjs');
 const now=Date.now(),today=questDay(now),tomorrow=questDay(now+86400000);
 const fixture=()=>{const data=createEmptyWorkspace();const settings=defaults();
  data.checklist=[
   {id:'a',title:'Synthetic priority',list:'quick',done:false,estimate:30,plannedFor:today},
   {id:'b',title:'Synthetic carry',list:'quick',done:false,estimate:20,plannedFor:today,deadline:new Date(now+3600000).toISOString()},
   {id:'c',title:'Synthetic leave',list:'quick',done:false,plannedFor:today},
   {id:'d',title:'Synthetic future',list:'quick',done:false,plannedFor:tomorrow},
   {id:'e',title:'Synthetic blocked',list:'quick',done:false,blocked:true,plannedFor:today},
   {id:'f',title:'Long synthetic task '+('long-unbroken-description-'.repeat(7)),list:'quick',done:false,estimate:12,plannedFor:today}
  ];
  settings.plan={start:now,pausedAt:null,pausedMs:0,items:[{id:'a',minutes:30},{id:'b',minutes:20}]};
  data.quest_settings=[settings];return validateWorkspace(data);
 };
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:process.env.CHROMIUM_PATH?['--no-sandbox','--disable-dev-shm-usage','--no-proxy-server']:[]});
 const errors=[];
 async function setup(context,{theme='dark'}={}){
  let data=fixture(),revision=1,fail=false;
  data.user_preferences=[{id:'prefs',theme}];
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/workspace**',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.searchParams.has('assets'))return route.fulfill({json:[]});
   if(req.method()==='GET')return route.fulfill({json:{mode:'account',userId:'synthetic-review',email:'synthetic@example.test',revision,data}});
   const body=req.postDataJSON();assert.equal(body.action,'write');
   if(fail||body.revision!==revision)return route.fulfill({status:409,json:{error:'Synthetic revision conflict'}});
   data=validateWorkspace(body.data);revision++;return route.fulfill({json:{ok:true}});
  });
  await page.goto(base.href);
  const launch=page.getByRole('button',{name:'Open Side Quests'});
  await launch.waitFor();await launch.focus();await page.keyboard.press('Enter');
  const drawer=page.getByRole('dialog',{name:'Side Quests'});
  await drawer.waitFor();return {page,drawer,launch,getData:()=>data,setFail:v=>{fail=v}};
 }
 async function openPanel(drawer,name){const control=drawer.getByText(name,{exact:true});await control.click();}
 async function audit(page,label){
  await page.addScriptTag({path:axePath});
  const r=await page.evaluate(async()=>await window.axe.run('.sq-drawer',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}));
  console.log(label,'axe',r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.slice(0,4).map(n=>({target:n.target,summary:n.failureSummary?.slice(0,250)}))})));
  check(r.violations.length===0,label+' zero applicable automated violations');
 }
 async function focused(page){return page.evaluate(()=>{const e=document.activeElement;return {tag:e?.tagName,label:e?.getAttribute('aria-label'),text:e?.innerText?.slice(0,100),inside:!!e?.closest('dialog[open]'),class:e?.className}});}
 async function metrics(drawer,label){
  const result=await drawer.evaluate(el=>{const s=el.querySelector('.sq-scroll');const panels=[...el.querySelectorAll('.sq-review-panel[open]')];
   const controls=panels.flatMap(p=>[...p.querySelectorAll('summary,button,input:not([type=checkbox]),textarea,label.sq-review-choice')]).filter(e=>!e.disabled&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0);
   return {viewport:innerWidth,drawerW:el.clientWidth,drawerScroll:el.scrollWidth,scrollW:s.clientWidth,scrollContent:s.scrollWidth,small:controls.map(e=>({text:e.getAttribute('aria-label')||e.textContent?.trim().slice(0,60)||e.tagName,w:Math.round(e.getBoundingClientRect().width),h:Math.round(e.getBoundingClientRect().height)})).filter(x=>x.h<44||x.w<44)};
  });
  check(result.drawerScroll<=result.drawerW+1&&result.scrollContent<=result.scrollW+1,label+' no horizontal overflow',JSON.stringify(result));
  check(!result.small.length,label+' review touch targets >=44px',JSON.stringify(result.small));
  console.log(label,JSON.stringify({viewport:result.viewport,drawer:result.drawerW,scroll:result.scrollContent,smallTargets:result.small.length}));
 }
 try{
  for(const theme of ['dark','light']){
   const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   const {page,drawer,launch,getData,setFail}=await setup(ctx,{theme});
   const a=await focused(page);check(a.inside&&a.label==='Close Side Quests',theme+' initial focus inside drawer',JSON.stringify(a));
   await openPanel(drawer,'Morning plan');await openPanel(drawer,'End-of-day review');await openPanel(drawer,'Focus timer');
   await audit(page,theme+' open review');
   await metrics(drawer,theme+' 390x844');
   const session=await ctx.newCDPSession(page);await session.send('Accessibility.enable');
   const ax=(await session.send('Accessibility.getFullAXTree')).nodes.filter(n=>!n.ignored);
   const roles=ax.filter(n=>['dialog','DisclosureTriangle','generic','checkbox','progressbar','timer','status','spinbutton','textbox'].includes(n.role?.value)&&n.name?.value).map(n=>({role:n.role.value,name:n.name.value,description:n.description?.value}));
   const progress=ax.find(n=>n.role?.value==='progressbar');
   check(!!progress?.name?.value,theme+' pace progress accessible name');
   const priority=ax.find(n=>n.role?.value==='checkbox'&&n.name?.value==='Priority: Synthetic priority');
   check(!!priority,theme+' named priority checkbox');
   check(!!priority?.description?.value&&/30/.test(priority.description.value),theme+' priority estimate accessibility description',JSON.stringify({name:priority?.name?.value,description:priority?.description?.value}));
   const blocked=ax.find(n=>n.role?.value==='checkbox'&&n.name?.value==='Carry forward: Synthetic blocked');
   check(/blocked/i.test(blocked?.description?.value||''),theme+' carry-forward blocked description');
   const timer=ax.find(n=>n.role?.value==='timer');check(timer?.name?.value==='Focus timer remaining',theme+' named focus timer');
   console.log(theme,'AX review excerpt',JSON.stringify(roles.filter(n=>/Side Quests|Morning plan|End-of-day review|Priority: Synthetic priority|Available focus|Reflection|pacing/i.test(n.name))));
   if(theme==='dark'){
    await drawer.getByRole('checkbox',{name:'Priority: Synthetic priority',exact:true}).focus();
    await page.keyboard.press('Space');await drawer.getByRole('checkbox',{name:'Priority: Synthetic carry',exact:true}).focus();await page.keyboard.press('Space');
    await drawer.getByRole('checkbox',{name:'Priority: Synthetic leave',exact:true}).focus();await page.keyboard.press('Space');
    const selected=drawer.getByText(/3\/3 selected/);await selected.waitFor();
    check(await selected.evaluate(e=>!!e.closest('[role=status],[aria-live=polite]')),theme+' selection updates announced');
    setFail(true);await drawer.getByRole('button',{name:'Save morning plan'}).focus();await page.keyboard.press('Enter');await drawer.getByText('Plan not saved.',{exact:false}).waitFor();
    check(getData().quest_settings[0].reviews.length===0,'failed save does not mutate fixture');
    const failedFocus=await focused(page);check(failedFocus.inside&&/Plan not saved/.test(failedFocus.text||''),'failed morning save focuses retry guidance',JSON.stringify(failedFocus));
    setFail(false);await drawer.getByRole('button',{name:'Save morning plan'}).focus();await page.keyboard.press('Enter');await drawer.getByRole('button',{name:'Edit morning plan'}).waitFor();
    const after=await focused(page);check(after.inside&&/Morning plan|Saved/.test(after.text||after.label||''),theme+' focus retained after morning save',JSON.stringify(after));
    const morningStatus=drawer.getByRole('status').filter({hasText:/Morning plan saved/});
    check(await morningStatus.count()>0,theme+' morning success announcement');
    await drawer.getByRole('button',{name:'Edit morning plan'}).focus();await page.keyboard.press('Enter');await drawer.getByRole('button',{name:'Save morning plan'}).waitFor();
    const editFocus=await focused(page);check(editFocus.inside&&editFocus.tag!=='BODY',theme+' edit restores focus',JSON.stringify(editFocus));
    await drawer.getByRole('button',{name:'Cancel',exact:true}).focus();await page.keyboard.press('Enter');await drawer.getByRole('button',{name:'Edit morning plan'}).waitFor();
    const cancelFocus=await focused(page);check(cancelFocus.inside,theme+' cancel retains focus',JSON.stringify(cancelFocus));
    await drawer.getByRole('checkbox',{name:'Carry forward: Synthetic carry',exact:true}).focus();await page.keyboard.press('Space');
    setFail(true);await drawer.getByRole('button',{name:'Close day & carry 1 forward'}).focus();await page.keyboard.press('Enter');await drawer.getByText('Day not closed.',{exact:false}).waitFor();
    const failureFocus=await focused(page);check(failureFocus.inside&&/Day not closed/.test(failureFocus.text||''),'failed evening save focuses retry guidance',JSON.stringify(failureFocus));
    check(getData().checklist.find(i=>i.id==='b').plannedFor===today,'failed evening save does not roll over task');
    setFail(false);await drawer.getByRole('button',{name:'Close day & carry 1 forward'}).focus();await page.keyboard.press('Enter');await drawer.getByText(/Saved snapshot/).waitFor();
    const closed=await focused(page);check(closed.inside&&/End-of-day review|Closed/.test(closed.text||closed.label||''),theme+' evening save retains focus',JSON.stringify(closed));
    const eveningStatus=drawer.getByRole('status').filter({hasText:/Day closed/});
    check(await eveningStatus.count()>0,theme+' evening success announcement');
    check(getData().checklist.find(i=>i.id==='b').plannedFor===tomorrow,'carry-forward remains functional');
    await audit(page,theme+' closed review');
    await page.keyboard.press('Escape');await drawer.waitFor({state:'hidden'});check(await launch.evaluate(e=>document.activeElement===e),theme+' Escape returns focus to launcher',JSON.stringify(await focused(page)));
   }
   await ctx.close();
  }
  for(const [label,device,viewport] of [
   ['Small phone',devices['iPhone SE'],{width:320,height:568}],
   ['iPhone-size portrait',devices['iPhone 13'],{width:390,height:844}],
   ['Android-size portrait',devices['Pixel 7'],{width:412,height:915}],
   ['Phone landscape',devices['iPhone 13 landscape'],{width:844,height:390}],
   ['Tablet portrait',devices['iPad Mini'],{width:768,height:1024}]
  ]){
   const ctx=await browser.newContext({...device,viewport,defaultBrowserType:undefined,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   const {page,drawer}=await setup(ctx);await openPanel(drawer,'Morning plan');await openPanel(drawer,'End-of-day review');
   await metrics(drawer,label);
   const checkbox=drawer.getByRole('checkbox',{name:'Priority: Synthetic priority',exact:true});
   const labelRow=checkbox.locator('..');await labelRow.tap();check(await checkbox.isChecked(),label+' whole choice row responds to touch');
   await ctx.close();
  }
  check(errors.length===0,'no browser exceptions',JSON.stringify(errors));
  console.log('Accessibility and touch findings:',failures.length,failures);
  if(!diagnostic)assert.deepEqual(failures,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
