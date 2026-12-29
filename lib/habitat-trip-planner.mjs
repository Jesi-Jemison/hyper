// Server-side adapter only. The API key must never be sent to the browser.
const endpoint='https://api.transport.nsw.gov.au/v1/tp/trip';
const modes={1:'Train',4:'Light rail',5:'Bus',7:'Coach',9:'Ferry',11:'School bus',99:'Walk',100:'Walk',107:'Cycle'};

export function tripURL({latitude,longitude,destinationStop,date,time='0830'}) {
 if(!Number.isFinite(latitude)||latitude < -90||latitude > 90||!Number.isFinite(longitude)||longitude < -180||longitude > 180) throw Error('Verified coordinates are required.');
 if(!/^\d+$/.test(String(destinationStop??''))) throw Error('A verified destination stop ID is required.');
 if(!/^\d{8}$/.test(date)||!/^([01]\d|2[0-3])[0-5]\d$/.test(time)) throw Error('Use a valid Sydney date and time.');
 const year=Number(date.slice(0,4)), month=Number(date.slice(4,6)), day=Number(date.slice(6,8));
 const parsed=new Date(Date.UTC(year,month-1,day));
 if(parsed.getUTCFullYear()!==year||parsed.getUTCMonth()!==month-1||parsed.getUTCDate()!==day||[0,6].includes(parsed.getUTCDay())) throw Error('Choose a valid weekday.');
 const u=new URL(endpoint);
 for(const [k,v] of Object.entries({outputFormat:'rapidJSON',coordOutputFormat:'EPSG:4326',depArrMacro:'arr',itdDate:date,itdTime:time,type_origin:'coord',name_origin:`${longitude}:${latitude}:EPSG:4326`,type_destination:'stop',name_destination:String(destinationStop),TfNSWTR:'false'})) u.searchParams.set(k,v);
 return u;
}

export function summariseJourney(journey,checkedAt=new Date()) {
 const legs=journey?.legs;
 if(!Array.isArray(legs)||!legs.length) return null;
 const plannedTime=v=>typeof v==='string'&&/(?:Z|[+-]\d{2}:?\d{2})$/i.test(v)?Date.parse(v):NaN;
 const departure=plannedTime(legs[0]?.origin?.departureTimePlanned),arrival=plannedTime(legs.at(-1)?.destination?.arrivalTimePlanned);
 if(!Number.isFinite(departure)||!Number.isFinite(arrival)||arrival<=departure||!Number.isFinite(checkedAt.getTime())) return null;
 const mapped=legs.map(l=>({mode:l?.transportation?.iconId===23?'On demand':/^Sydney Metro Network M[0-9]+\b/i.test(l?.transportation?.name??'')?'Metro':modes[l?.transportation?.product?.class]??'Unknown',line:l?.transportation?.name??null,origin:l?.origin?.name??null,destination:l?.destination?.name??null,durationSeconds:Number.isFinite(l?.duration)&&l.duration>=0?l.duration:null}));
 const walking=mapped.filter(l=>l.mode==='Walk');
 const transit=mapped.filter(l=>['Train','Metro','Light rail','Bus','Coach','Ferry','School bus','On demand'].includes(l.mode));
 return {status:'planned',minutes:Math.ceil((arrival-departure)/60000),walkingMinutes:walking.every(l=>l.durationSeconds!==null)?Math.ceil(walking.reduce((n,l)=>n+l.durationSeconds,0)/60):null,transfers:mapped.some(l=>l.mode==='Unknown')?null:Math.max(0,transit.length-1),legs:mapped,departure:new Date(departure).toISOString(),arrival:new Date(arrival).toISOString(),checkedAt:checkedAt.toISOString()};
}

export async function requestTripAlternatives(options,apiKey,fetchImpl=fetch) {
 if(typeof apiKey!=='string'||!apiKey.trim()) throw Error('A server-side TfNSW API key is required.');
 const response=await fetchImpl(tripURL(options),{headers:{Authorization:`apikey ${apiKey}`,Accept:'application/json'},signal:AbortSignal.timeout(12000)});
 if(!response.ok) throw Error(`TfNSW request failed (${response.status}).`);
 const data=await response.json();
 return Array.isArray(data?.journeys)?data.journeys.map(j=>summariseJourney(j)).filter(Boolean):[];
}
