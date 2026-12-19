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
  if(l?.type!=='singlehouse'||String(l.buildingNumber??'').replace(/\s/g,'').toLowerCase()!==number||normalize(l.streetName)!==street||normalize(l.parent?.name)!==locality)return false;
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
