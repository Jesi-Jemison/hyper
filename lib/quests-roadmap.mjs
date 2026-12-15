import { validateWorkspace } from './local-core.mjs';
const statuses={backlog:'idea',ready:'planned',in_progress:'building',review:'testing',done:'released',cancelled:'cancelled'};
const reverse={idea:'backlog',scoped:'ready',planned:'ready',building:'in_progress',testing:'review',released:'done',deferred:'backlog',cancelled:'cancelled'};
const normal=value=>String(value??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const host=value=>{try{return new URL(value).hostname}catch{return ''}};
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export function parseQuestsRoadmap(input){
 if(!input||input.format!=='quests-roadmap'||input.version!==1||typeof input.revision!=='string'||!/^[a-f0-9]{64}$/.test(input.revision)||!Array.isArray(input.projects)||input.projects.length>100)throw Error('Not a supported Quests roadmap.');
 const ids=new Set();let count=0;
 for(const p of input.projects){if(!uuid.test(p.id)||typeof p.slug!=='string'||!/^[a-z0-9-]+$/.test(p.slug)||typeof p.name!=='string'||p.name.length>160||!p.name.trim()||!Array.isArray(p.items)||!Array.isArray(p.aliases)||p.aliases.some(x=>typeof x!=='string'||x.length>160))throw Error('Invalid roadmap project.');
  if(p.site_url&&(!p.site_url.startsWith('https://')||!(host(p.site_url).endsWith('.jesicat.online')||host(p.site_url)==='talos-app.streamlit.app')))throw Error('Unexpected roadmap site.');
  for(const item of p.items){count++;if(!uuid.test(item.id)||ids.has(item.id)||!Object.hasOwn(statuses,item.status)||item.publicApproved!==true||typeof item.title!=='string'||!item.title.trim()||item.title.length>300||typeof item.description!=='string'||item.description.length>2000||!['high','medium','low'].includes(item.priority))throw Error('Invalid roadmap item.');ids.add(item.id)}
 }if(count>500)throw Error('Roadmap is too large.');return structuredClone(input);
}
export function previewQuestsRoadmap(workspace,input){
 const feed=parseQuestsRoadmap(input),data=validateWorkspace(workspace),now=new Date().toISOString();let addedProjects=0,addedFeatures=0,updatedFeatures=0;const conflicts=[];
 for(const p of feed.projects){
  const mapped=data.projects.filter(x=>x.quests_slug===p.slug||data.source_mappings.some(m=>m.source_label==='quests-roadmap'&&m.external_id===p.slug&&m.target_id===x.id));
  const candidates=mapped.length?mapped:data.projects.filter(x=>[p.name,...p.aliases].some(name=>normal(name)===normal(x.name))||(p.site_url&&host(x.site_url)===host(p.site_url)));
  if(candidates.length>1){conflicts.push(`${p.name}: more than one matching project; nothing imported for this project.`);continue}
  let project=candidates[0];
  if(!project){if(data.projects.some(x=>x.id===p.id||x.slug===p.slug)){conflicts.push(`${p.name}: project identity needs review.`);continue}project={id:p.id,user_id:'local-owner',slug:p.slug,name:p.name,category:p.category??null,purpose:p.description??null,description:p.description??null,lifecycle:'untriaged',priority:'medium',verification_state:'source_documented',next_action:null,repository_url:null,site_url:p.site_url??null,risk_summary:null,updated_at:now,created_at:now,quests_slug:p.slug};data.projects.push(project);addedProjects++}
  if(!data.source_mappings.some(m=>m.source_label==='quests-roadmap'&&m.external_id===p.slug))data.source_mappings.push({id:p.id,user_id:'local-owner',source_label:'quests-roadmap',external_id:p.slug,entity_type:'project',target_id:project.id});
  // Matching does not change the owner's existing description, next action or project status.
  for(const item of p.items){
   let feature=data.features.find(x=>x.quests_item_id===item.id);
   if(!feature){const sameTitle=data.features.filter(x=>x.project_id===project.id&&normal(x.title)===normal(item.title));if(sameTitle.length){conflicts.push(`${p.name}: “${item.title}” already exists without a source mapping; kept the existing record.`);continue}if(data.features.some(x=>x.id===item.id)){conflicts.push(`${p.name}: item identity needs review.`);continue}
    feature={id:item.id,user_id:'local-owner',project_id:project.id,title:item.title,description:item.description,status:statuses[item.status],phase:'Quests roadmap',priority:item.priority,acceptance_criteria:item.description,release_id:null,updated_at:now,quests_item_id:item.id,quests_slug:p.slug,quests_source_status:statuses[item.status]};data.features.push(feature);addedFeatures++;
   }else if(feature.status===feature.quests_source_status){if(feature.status!==statuses[item.status]){feature.status=statuses[item.status];feature.updated_at=now;updatedFeatures++}feature.quests_source_status=statuses[item.status];}
   else if(feature.status!==statuses[item.status])conflicts.push(`${p.name}: “${item.title}” changed in Hyper; kept your status.`);
  }
 }
 return {data:validateWorkspace(data),feed,addedProjects,addedFeatures,updatedFeatures,conflicts};
}
export function exportQuestsUpdates(workspace,input,selectedIds){
 const feed=parseQuestsRoadmap(input),data=validateWorkspace(workspace);if(!Array.isArray(selectedIds)||selectedIds.length>500)throw Error('Select the status changes to return.');
 const allowed=new Set(feed.projects.flatMap(p=>p.items.map(i=>i.id)));const ids=new Set(selectedIds);if(ids.size!==selectedIds.length||[...ids].some(id=>!allowed.has(id)))throw Error('Unknown or repeated roadmap selection.');
 const updates=[];for(const id of ids){const f=data.features.find(x=>x.quests_item_id===id);if(!f||!Object.hasOwn(reverse,f.status))throw Error('A selected item has no supported status.');updates.push({id,status:reverse[f.status]})}
 // Only known source IDs and statuses are exported. Titles, notes, people and other projects stay private.
 return {format:'quests-roadmap-updates',version:1,base_revision:feed.revision,publication_approved:true,updates};
}
