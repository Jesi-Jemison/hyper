import {createHash} from 'node:crypto';
import {validateWorkspace,createEmptyWorkspace} from './local-core.mjs';
import {validateAgainstSchema} from './manifest-validation.mjs';
import {readFileSync} from 'node:fs';

const schema=JSON.parse(readFileSync(new URL('./project-manifest.schema.json',import.meta.url),'utf8'));
const pipeline=JSON.parse(readFileSync(new URL('./approval-pipeline.json',import.meta.url),'utf8'));
export const PHASES=["Discovery","Foundation","Product Design","Core Build","Feature Expansion","Integration","Quality & Polish","Approval & Release","Maintenance"];
const stableId=(owner,repo,key)=>{
 const h=createHash('sha256').update(owner+':github:'+repo+':'+key).digest('hex');
 return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32);
};
const repoUrl=r=>'https://github.com/'+r.owner.login+'/'+r.name;
const canonicalUrl=value=>{
 try {const u=new URL(value);if(u.protocol!=='https:'||u.hostname!=='github.com'||u.search||u.hash)return '';return u.origin+u.pathname.replace(/\/$/,'').replace(/\.git$/,'').toLowerCase();}
 catch{return '';}
};
export function prepareManifest(raw,repository){
 if(!Number.isSafeInteger(repository.id)||repository.id<1||repository.owner?.login!=='Jesi-Jemison'||!/^[A-Za-z0-9._-]+$/.test(repository.name)||!repository.created_at||!Number.isFinite(Date.parse(repository.created_at))) throw new Error('Invalid authorised GitHub repository identity.');
 if(typeof raw!=='string'||Buffer.byteLength(raw)>65536)throw new Error('Manifest exceeds 64 KiB.');
 let manifest;try{manifest=JSON.parse(raw);}catch{throw new Error('Manifest must use the documented JSON-compatible YAML syntax.');}
 validateAgainstSchema(manifest,schema);
 if(!manifest.hyper.enabled||!manifest.hyper.auto_register)throw new Error('Automatic registration is disabled.');
 if(manifest.repository.id!=null&&manifest.repository.id!==repository.id)throw new Error('Manifest repository ID mismatch.');
 if(manifest.repository.name!=='__REPOSITORY__'&&manifest.repository.name!==repository.name)throw new Error('Manifest repository name mismatch.');
 if(manifest.repository.name==='__REPOSITORY__'){
  manifest.project.name=repository.name;
  manifest.project.slug=repository.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  manifest.project.description=repository.description||'Scope awaiting confirmation.';
 }
 manifest.repository={owner:repository.owner.login,name:repository.name,id:repository.id};
 if(manifest.deployment?.domain){
  const domain=manifest.deployment.domain;
  if(!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(domain))throw new Error('Deployment domain must be a hostname.');
 }
 return manifest;
}
export function registerSnapshot(current,{repository,manifest,ownerId,commit,now=new Date().toISOString()}){
 if(!/^[0-9a-f-]{36}$/i.test(ownerId)||!/^([0-9a-f]{40}|[0-9a-f]{64})$/i.test(commit))throw new Error('Missing verified owner or commit.');
 validateAgainstSchema(manifest,schema);
 if(manifest.repository.id!==repository.id||manifest.repository.owner!==repository.owner?.login||manifest.repository.name!==repository.name||repository.owner.login!=='Jesi-Jemison')throw new Error('Repository identity mismatch.');
 if(!manifest.hyper.enabled||!manifest.hyper.auto_register)throw new Error('Automatic registration is disabled.');
 const data=validateWorkspace(structuredClone(current||createEmptyWorkspace()));
 const registered=data.projects.filter(p=>p.standard_registration?.repository_id===repository.id);
 const url=repoUrl(repository);
 const urlMatches=data.projects.filter(p=>canonicalUrl(p.repository_url)===canonicalUrl(url));
 if(registered.length>1||urlMatches.length>1||registered.length&&urlMatches.some(p=>p.id!==registered[0].id))throw new Error('Ambiguous existing Hyper projects; manual reconciliation required.');
 let project=registered[0]||urlMatches[0];const created=!project;
 if(project?.standard_registration && project.standard_registration.repository_id!==repository.id)throw new Error('Existing Hyper project belongs to a different repository ID; manual reconciliation required.');
 const id=project?.id||stableId(ownerId,repository.id,'project');
 const record=(key,fields)=>({id:stableId(ownerId,repository.id,key),user_id:ownerId,project_id:id,created_at:now,updated_at:now,...fields});
 const add=(collection,key,fields)=>{const row=record(key,fields);if(!data[collection].some(r=>r.id===row.id))data[collection].push(row);return row.id;};
 if(!project){
  project={id,user_id:ownerId,slug:manifest.project.slug+'-'+repository.id,name:manifest.project.name,category:manifest.project.category,purpose:manifest.project.description,description:manifest.project.description,lifecycle:'planning',priority:'medium',verification_state:'unverified',next_action:'Confirm scope and architecture; verify the first build.',repository_url:url,site_url:manifest.deployment?.domain?'https://'+manifest.deployment.domain:null,risk_summary:null,created_at:repository.created_at,updated_at:now};
  data.projects.push(project);
 }
 const previous=project.standard_registration;
 const managed={name:manifest.project.name,description:manifest.project.description,purpose:manifest.project.description,category:manifest.project.category,repository_url:url,site_url:manifest.deployment?.domain?'https://'+manifest.deployment.domain:null};
 const baseline={...(previous?.last_synced||{})};const conflicts=[];
 for(const [field,value] of Object.entries(managed)){
  if(created||project[field]==null||project[field]===''||previous&&Object.hasOwn(previous.last_synced||{},field)&&project[field]===previous.last_synced[field]){
   project[field]=value;baseline[field]=value;
  }else if(project[field]===value){baseline[field]=value;}
  else conflicts.push(field);
 }
 const manifestHash=createHash('sha256').update(JSON.stringify(manifest)).digest('hex');
 const gates=structuredClone(previous?.approval_gates||[]);
 for(const definition of pipeline.gates){
  const existing=gates.find(g=>g.id===definition.id);
  if(!existing){
   gates.push({...structuredClone(definition),evidence_requirement:definition.evidence,status:'not_started',reviewer:null,reviewed_at:null,evidence:[],applicable_version:commit,blockers:[],notes:'',history:[]});
  }else{
   const additions=definition.checks.filter(check=>!(existing.checks||[]).includes(check));
   existing.checks=[...(existing.checks||[]),...additions];
   existing.pass_criteria=definition.pass_criteria;
   if(additions.length){existing.revalidation_required=true;existing.revalidation_reason='Required checklist expanded; review the additional checks.';}
  }
 }
 // Keep reviewed versions and decisions intact. A new source commit needs an
 // impact review before earlier technical/page/release evidence can be reused.
 if(previous)for(const gate of gates){
  if(previous.manifest_hash!==manifestHash || previous.source_commit!==commit&&gate.id!=='00'){
   gate.revalidation_required=true;
   gate.revalidation_reason=previous.manifest_hash!==manifestHash?'Manifest changed; review scope and configuration impact.':'Source commit changed; assess affected checks before reusing prior evidence.';
   gate.pending_version=commit;
  }
 }
 project.standard_registration={version:1,repository_id:repository.id,repository_full_name:repository.owner.login+'/'+repository.name,manifest_hash:manifestHash,source_commit:commit,registered_at:previous?.registered_at||now,last_synced:baseline,conflicts,manifest,approval_gates:gates};
 project.updated_at=now;
 for(const [i,phase]of PHASES.entries()){
  add('features','phase:'+i,{title:phase,description:'Standard lifecycle phase '+i+'. Confirm project-specific scope before implementation.',status:'planned',phase:String(i)+'. '+phase,priority:'medium',acceptance_criteria:'Applicable phase work verified with evidence; required approval dependencies satisfied.',release_id:null});
  add('milestones','milestone:'+i,{title:phase+' verified',status:'planned',due_date:null});
 }
 const tasks=['Confirm scope and audience','Choose architecture and privacy boundaries','Verify repository installation and build','Define feature acceptance criteria','Inventory pages and visual assets','Verify integrations and access boundaries','Prepare owner reviews and release documentation'];
 tasks.forEach((title,i)=>add('tasks','task:'+i,{title,description:'Record implementation and verification evidence before completion.',status:'backlog',kind:'task',priority:'medium',position:i,start_date:null,due_date:null,next_step:null}));
 for(const gate of gates)add('tasks','gate:'+gate.id,{title:'Gate '+gate.id+': '+gate.name,description:gate.checks.map(c=>'- [ ] '+c).join('\n')+'\nEvidence: '+gate.evidence_requirement+'. Owner approval remains explicit.',status:'backlog',kind:'approval',priority:'medium',position:tasks.length+Number(gate.id),start_date:null,due_date:null,next_step:'Collect evidence for commit '+commit});
 add('links','repository-link',{title:'GitHub repository',url,type:'repository'});
 add('notes','overview',{title:'Registration overview',content:'Source: '+url+' at '+commit+'\nBackend and hosting declarations require technical verification.\nDefinition of done: verified implementation, current documentation, applicable gates and explicit owner design, page, asset and release approval.'});
 add('notes','open-decisions',{title:'Outstanding setup decisions',content:'Confirm product scope, architecture, hosting, backend, privacy boundaries and design direction. No approved decisions are inferred from repository creation.'});
 add('activity_events','repository-created',{event_type:'repository_created',title:'GitHub repository created',summary:'Repository creation verified from GitHub metadata.',created_at:repository.created_at});
 add('activity_events','registered',{event_type:'project_registered',title:'GitHub registration',summary:'Standard project structure registered from verified GitHub metadata.'});
 if(!previous||previous.manifest_hash!==manifestHash){
  add('sessions','registration:'+manifestHash,{summary:created?'Initial GitHub project registration':'GitHub project registration reconciled',works:'Overview, nine roadmap phases, planned milestones, setup tasks and eleven unverified approval gates populated.',broken:null,next_actions:'Confirm scope and complete technical verification before owner reviews.',blockers:conflicts.length?'Manual edits retained: '+conflicts.join(', '):null,commit_sha:commit,deployment_url:null});
 }
 return {data:validateWorkspace(data),projectId:id,created,conflicts};
}
export async function reconcileWorkspace(store,input,maxAttempts=5){
 for(let attempt=0;attempt<maxAttempts;attempt++){
  const row=await store.read();
  const result=registerSnapshot(row?.data,input);
  if(Buffer.byteLength(JSON.stringify(result.data))>3000000)throw new Error('Workspace exceeds the supported size.');
  if(await store.compareAndSwap(row?.revision??null,result.data))return {...result,attempts:attempt+1};
 }
 throw new Error('Workspace remained busy. Retry registration safely.');
}
