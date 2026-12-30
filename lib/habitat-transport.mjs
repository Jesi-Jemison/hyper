import {requestTripAlternatives} from './habitat-trip-planner.mjs';
// Use the building, never the individual apartment, for travel estimates.
// A fuzzy number match is allowed only when a unique exact street/suburb
// candidate falls within an explicit building-number range. Never use a
// neighbouring number or suburb centroid.
const streetTypes={st:'street',rd:'road',ave:'avenue',pde:'parade',hwy:'highway',dr:'drive',pl:'place',ct:'court',cr:'crescent',cres:'crescent',cct:'circuit',ln:'lane',tce:'terrace',cl:'close',blvd:'boulevard',bvd:'boulevard',esp:'esplanade',gr:'grove',grv:'grove',sq:'square',pkwy:'parkway'};
const normalize=s=>String(s??'').toLowerCase().replace(/[.,]/g,' ').replace(/\s+/g,' ').trim().split(' ').map(x=>streetTypes[x]??x).join(' ');
const numberKey=s=>String(s??'').replace(/[–—−]/g,'-').replace(/\s/g,'').toLowerCase();
const escapeRegex=s=>s.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&');
export function buildingAddress(address,suburb){
 if(typeof address!=='string'||typeof suburb!=='string'||!suburb.trim())return null;
 // Unit 5/12, U5/12, Apartment 5, 12, Apt 5 12, G01/12.
 const withoutUnit=address.trim().replace(/^(?:(?:unit|apartment|apt\.?|flat|suite)\s*|u(?=\d))[a-z\d.]+\s*(?:\/|,|\s+)\s*/i,'').replace(/^[a-z\d.]+\s*\/\s*/i,'').trim();
 let first=withoutUnit.split(',')[0].trim();
 const locality=suburb.trim();
 first=first.replace(new RegExp('\\s+'+escapeRegex(locality)+'(?:\\s*,?\\s*(?:NSW|New South Wales))?(?:\\s+\\d{4})?$','i'),'').trim();
 const parts=first.match(/^(\d+[a-z]?(?:\s*[-–—−]\s*\d+[a-z]?)?)\s+(.+)$/i);
 if(!parts)return null;
 const number=numberKey(parts[1]),street=parts[2].trim();
 return {number,street,locality,query:number+' '+street+' '+locality,fullQuery:withoutUnit};
}
function numericRange(n){
 const m=n.match(/^(\d+)(?:-(\d+))?$/);if(!m)return null;
 const low=Number(m[1]),high=m[2]===undefined?low:Number(m[2]);
 return Number.isSafeInteger(low)&&Number.isSafeInteger(high)&&low>0&&high>=low?{low,high}:null;
}
function rangeContains(outer,inner){
 if(outer.low>inner.low||outer.high<inner.high)return false;
 // Same-parity ranges are normally on one side of the street.
 return outer.low%2!==outer.high%2||outer.low%2===inner.low%2&&outer.low%2===inner.high%2;
}
function compatibleNumber(a,b){
 const left=numericRange(a),right=numericRange(b);
 return left&&right&&(left.low!==left.high||right.low!==right.high)&&(rangeContains(left,right)||rangeContains(right,left));
}
function addressResolution(parsed,locations){
 if(!parsed||!Array.isArray(locations))return {status:'miss'};
 const matching=locations.filter(l=>{
  if(l?.type!=='singlehouse'||l.parent?.type!=='locality'||normalize(l.streetName)!==normalize(parsed.street)||normalize(l.parent?.name)!==normalize(parsed.locality))return false;
  const [lat,lon]=l.coord??[];
  return Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=-38&&lat<=-28&&lon>=140&&lon<=154;
 });
 const exact=matching.filter(l=>numberKey(l.buildingNumber)===parsed.number);
 const compatible=exact.length?exact:matching.filter(l=>compatibleNumber(parsed.number,numberKey(l.buildingNumber)));
 if(compatible.length!==1)return {status:compatible.length?'ambiguous':'miss'};
 const [latitude,longitude]=compatible[0].coord;
 return {status:'matched',address:{latitude,longitude,match:exact.length?'exact-address':'building-range-estimate'}};
}
export function resolveAddress(address,suburb,locations){
 return addressResolution(buildingAddress(address,suburb),locations).address??null;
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
 const parsed=buildingAddress(property.address,property.suburb);
 if(!parsed||parsed.query.length>300)return {status:'unavailable',reason:'address-not-uniquely-matched'};
 // Prefer the compact unit-free building and locality immediately. Retry only
 // a true miss, not ambiguous matches. Range fallback searches its first
 // street number but validates the response against the original range.
 let resolution=addressResolution(parsed,await search(parsed.query));
 const range=numericRange(parsed.number);
 const alternate=range&&range.low!==range.high
  ?range.low+' '+parsed.street+' '+parsed.locality
  :parsed.fullQuery;
 if(resolution.status==='miss'&&alternate!==parsed.query&&alternate.length<=300){
  resolution=addressResolution(parsed,await search(alternate));
 }
 const address=resolution.address;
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
 return {...journey,checkedAt:checkedAt.toISOString(),referenceDate:date,referenceTime:'08:30',timezone:'Australia/Sydney',provider:'TfNSW Trip Planner',addressMatch:address.match,propertyId};
}
