// Private, date-specific inspection route evidence. Legacy numeric overrides remain separate.
import {streetDestination} from './habitat-buildings.mjs';
const dayPattern=/^\d{4}-\d{2}-\d{2}$/;
const timingContext=(date,minute)=>{
 if(!dayPattern.test(date)||!Number.isInteger(minute)||minute< -1440||minute>=2880)return null;
 const d=new Date(date+'T00:00:00Z');
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)return null;
 d.setUTCMinutes(minute);
 return d.toISOString().slice(0,16);
};
const endpoint=value=>typeof value==='string'?streetDestination(value).trim().replace(/\s+/g,' '):'';
const canonical=value=>endpoint(value).toLowerCase().replace(/\s*,\s*/g,',');
export function legContext(date,from,to,mode,by,earliest,buffer){
 const fromAddress=endpoint(from),toAddress=endpoint(to),timing=by!=null?'arrive':'depart';
 const reference=timingContext(date,by!=null?by-buffer:earliest);
 if(!fromAddress||!toAddress||!reference||!['driving','walking','transit','bicycling'].includes(mode))return null;
 return {date,from:fromAddress,to:toAddress,mode,timing,reference,key:JSON.stringify([date,canonical(from),canonical(to),mode,timing,reference])};
}
const maxAge=7*86400000;
const minutes=value=>value!==''&&value!=null&&Number.isInteger(Number(value))&&Number(value)>=1&&Number(value)<=1440?Number(value):null;
function sourceURL(value){
 if(!value)return '';
 try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=600?u.href:''}catch{return ''}
}
const text=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
export function readRouteEvidence(prefs,context,now=new Date()){
 const r=context&&prefs?.journeyEvidence?.[context.key];
 if(!r||r.context!==context.key)return {status:'unchecked',record:null};
 const f=r.failure;
 const valid=r.estimate&&minutes(r.estimate.low)===r.estimate.low&&minutes(r.estimate.high)===r.estimate.high&&r.estimate.low<=r.estimate.high&&typeof r.estimate.provider==='string'&&r.estimate.provider.trim()&&typeof r.estimate.note==='string'&&r.estimate.note.trim()&&['time-specific','traffic-range'].includes(r.estimate.method);
 const age=+now-Date.parse(r.estimate?.checkedAt);
 const failed=f&&['blocked','not-found','conflict'].includes(f.status);
 if(failed)return {status:f.status,record:r,estimate:valid?r.estimate:null};
 if(valid)return {status:age>=0&&age<=maxAge?'timed':'stale',record:r,estimate:r.estimate};
 return {status:'unchecked',record:r};
}
export function makeRouteEvidence(context,input,prior,now=new Date()){
 if(!context?.key||!Number.isFinite(+now)||!input.confirmed)throw Error('Confirm the exact route and timing context.');
 const provider=text(input.provider,80),note=text(input.note,280),source=sourceURL(input.source);
 if(!provider||!note||input.source&&!source)throw Error('Enter the provider, evidence note and a valid source link if available.');
 const record={context:context.key,attempts:Math.min(9999,(Number.isSafeInteger(prior?.attempts)&&prior.attempts>=0?prior.attempts:0)+1)};
 const observed={provider,note,source,checkedAt:now.toISOString()};
 if(['blocked','not-found','conflict'].includes(input.method)){
  if(prior?.context===context.key&&prior.estimate)record.estimate=prior.estimate;
  if(prior?.context===context.key&&prior.previous)record.previous=prior.previous;
  record.failure={...observed,status:input.method};
  return record;
 }
 if(!['time-specific','traffic-range'].includes(input.method))throw Error('Select the evidence method.');
 const high=minutes(input.high),low=input.method==='traffic-range'?minutes(input.low):high;
 if(low==null||high==null||low>high)throw Error('Enter the reported minutes or a valid minimum and maximum.');
 record.estimate={...observed,method:input.method,low,high};
 // Preserve one prior estimate for this exact context, rather than discarding evidence on refresh.
 if(prior?.context===context.key&&prior.estimate)record.previous=prior.estimate;
 else if(prior?.context===context.key&&prior.previous)record.previous=prior.previous;
 return record;
}
export const routeEvidenceLabels={timed:'Time-specific route estimate',stale:'Timed estimate needs recheck',blocked:'Route check blocked','not-found':'Route not found in checked source',conflict:'Conflicting route evidence',legacy:'Previous estimate · timing not verified',unchecked:'Route not yet checked'};
