import {requestTripAlternatives} from './habitat-trip-planner.mjs';
// Address matches must be exact; never guess a location from a suburb or first hit.
const streetTypes={st:'street',rd:'road',ave:'avenue',pde:'parade',hwy:'highway',dr:'drive',pl:'place',ct:'court',cr:'crescent',cct:'circuit'};
const normalize=s=>String(s??'').toLowerCase().replace(/[.,]/g,' ').replace(/\s+/g,' ').trim().split(' ').map(x=>streetTypes[x]??x).join(' ');

export function resolveAddress(address,suburb,locations){
 if(typeof address!=='string'||typeof suburb!=='string'||!suburb.trim()||!Array.isArray(locations))return null;
 const first=address.split(',')[0].trim().replace(/^(?:unit\s*)?[a-z\d.]+\s*\/\s*/i,'');
 const parts=first.match(/^(\d+[a-z]?(?:\s*-\s*\d+[a-z]?)?)\s+(.+)$/i);
 if(!parts)return null;
 const number=parts[1].replace(/\s/g,'').toLowerCase(),street=normalize(parts[2]),locality=normalize(suburb);
 const candidates=locations.filter(l=>{
  if(l?.type!=='singlehouse'||l.parent?.type!=='locality'||String(l.buildingNumber??'').replace(/\s/g,'').toLowerCase()!==number||normalize(l.streetName)!==street||normalize(l.parent?.name)!==locality)return false;
  const [lat,lon]=l.coord??[];
  return Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=-38&&lat<=-28&&lon>=140&&lon<=154;
 });
 if(candidates.length!==1)return null;
 const [latitude,longitude]=candidates[0].coord;
 return {latitude,longitude,match:'exact-address'};
}

export function centralStop(locations){
 if(!Array.isArray(locations))return null;
 const candidates=locations.filter(l=>l?.type==='stop'&&normalize(l.disassembledName??l.name)==='central station'&&/^\d+$/.test(String(l.id??'')));
 return candidates.length===1?String(candidates[0].id):null;
}

export function stopFinderURL(query){
 if(typeof query!=='string'||!query.trim()||query.length>300)throw Error('Invalid location search');
 const url=new URL('https://api.transport.nsw.gov.au/v1/tp/stop_finder');
 for(const [key,value] of Object.entries({outputFormat:'rapidJSON',type_sf:'any',name_sf:query,coordOutputFormat:'EPSG:4326',anyMaxSizeHitList:'10',TfNSWSF:'true'}))url.searchParams.set(key,value);
 return url;
}

export function validReferenceDate(date,now=new Date()){
 if(typeof date!=='string'||!/^\d{8}$/.test(date)||!Number.isFinite(now.getTime()))return false;
 const y=+date.slice(0,4),m=+date.slice(4,6),d=+date.slice(6,8);
 const value=new Date(Date.UTC(y,m-1,d));
 if(value.getUTCFullYear()!==y||value.getUTCMonth()!==m-1||value.getUTCDate()!==d||[0,6].includes(value.getUTCDay()))return false;
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
 const today=Date.UTC(+parts.year,+parts.month-1,+parts.day);
 const days=(value.getTime()-today)/86400000;
 return days>=1&&days<=14;
}

// workspace must come from the signed-in owner's RLS-protected RPC, never from the client.
export async function calculateJourney({workspace,propertyId,date,apiKey,fetchImpl=fetch,checkedAt=new Date()}){
 if(typeof apiKey!=='string'||!apiKey.trim())return {status:'unavailable',reason:'provider-not-configured'};
 if(!validReferenceDate(date,checkedAt))return {status:'unavailable',reason:'invalid-reference-date'};
 if(typeof propertyId!=='string'||!Array.isArray(workspace?.properties))return {status:'unavailable',reason:'invalid-property'};
 const matches=workspace.properties.filter(p=>p?.id===propertyId);
 if(matches.length!==1||typeof matches[0].address!=='string'||typeof matches[0].suburb!=='string')return {status:'unavailable',reason:'property-not-found'};
 const property=matches[0];
 const search=async(text)=>{
  const response=await fetchImpl(stopFinderURL(text),{headers:{Authorization:`apikey ${apiKey}`,Accept:'application/json'},signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('Transport location lookup failed');
  const body=await response.json();
  return Array.isArray(body?.locations)?body.locations:[];
 };
 const buildingAddress=property.address.replace(/^(?:unit\s*)?[a-z\d.]+\s*\/\s*/i,'');
 const first=await search(buildingAddress);
 let address=resolveAddress(property.address,property.suburb,first);
 // Remove postcode noise only on a miss. Never resolve competing exact matches by retry.
 const compact=buildingAddress.split(',')[0].trim()+' '+property.suburb.trim();
 if(!address && compact!==buildingAddress && compact.length<=300 &&
    !first.some(hit=>resolveAddress(property.address,property.suburb,[hit]))){
  address=resolveAddress(property.address,property.suburb,await search(compact));
 }
 if(!address)return {status:'unavailable',reason:'address-not-uniquely-matched'};
 const destinationStop=centralStop(await search('Central Station'));
 if(!destinationStop)return {status:'unavailable',reason:'central-not-uniquely-matched'};
 // Evaluate every planned alternative; provider ordering is not a guarantee of an on-time scheduled arrival.
 const options={...address,destinationStop,date};
 const alternatives=await requestTripAlternatives(options,apiKey,fetchImpl);
 const qualifying=journeys=>journeys.filter(j=>{
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(j.arrival)).map(p=>[p.type,p.value]));
  return `${parts.year}${parts.month}${parts.day}`===date&&`${parts.hour}${parts.minute}${parts.second}`<='083000'&&j.minutes>=1&&j.minutes<=600;
 }).sort((a,b)=>Date.parse(b.arrival)-Date.parse(a.arrival)||a.minutes-b.minutes);
 let journey=qualifying(alternatives)[0];
 // Bounded fallback search earlier than the target; keep the original 08:30 cutoff.
 if(!journey){const earlier=await requestTripAlternatives({...options,time:'0800'},apiKey,fetchImpl);journey=qualifying(earlier)[0];if(!journey)return {status:'unavailable',reason:alternatives.length||earlier.length?'journey-outside-reference':'journey-not-found'};}
 return {...journey,checkedAt:checkedAt.toISOString(),referenceDate:date,referenceTime:'08:30',timezone:'Australia/Sydney',provider:'TfNSW Trip Planner',propertyId};
}
