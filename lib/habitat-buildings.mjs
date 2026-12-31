// Compare exact building addresses, never proximity or shared street names.
// Unit labels are kept separate; ranges and street-number suffixes must match.
const streetTypes={st:'street',rd:'road',ave:'avenue',av:'avenue',pde:'parade',hwy:'highway',cres:'crescent',ct:'court',pl:'place',dr:'drive',ln:'lane',tce:'terrace',cl:'close',bvd:'boulevard',blvd:'boulevard'};
const cleanAddress=value=>String(value??'').toLowerCase().replace(/[–—]/g,'-').replace(/\s*-\s*/g,'-').replace(/\./g,'').replace(/\s*,\s*/g,', ').replace(/\s+/g,' ').trim();
export function complexAddress(property){
 const address=cleanAddress(property?.address);
 const unit=address.match(/^(?:(?:unit|apartment|apt|flat|suite)\s+)?([a-z0-9]+(?:\/[a-z0-9]+)?)\s*\/\s*(\d+[a-z]?(?:-\d+[a-z]?)?\s+.+)$/);
 const named=address.match(/^(?:unit|apartment|apt|flat)\s+([a-z0-9]+)\s*,?\s+(\d+[a-z]?(?:-\d+[a-z]?)?\s+.+)$/);
 const parts=unit||named;if(!parts)return null;
 const rest=parts[2].replace(/,?\s+(?:nsw|new south wales)\s*\d{0,4}(?:\s*,?\s*australia)?$/,'').replace(/,?\s+\d{4}$/,'').trim();
 let suburb=cleanAddress(property?.suburb);
 const comma=rest.lastIndexOf(',');
 if(!suburb&&comma>=0)suburb=rest.slice(comma+1).trim();
 if(!suburb||['unknown','unspecified'].includes(suburb))return null;
 let street=rest;
 if(street.endsWith(' '+suburb))street=street.slice(0,-suburb.length).replace(/[,\s]+$/,'');
 else if(street.includes(','))return null; // conflicting locality, not a reliable match
 street=street.replace(/[,\s]+$/,'').split(' ').map(x=>streetTypes[x]||x).join(' ');
 if(!/^\d+[a-z]?(?:-\d+[a-z]?)?\s+\S+\s+\S+/.test(street))return null;
 return {key:street+'|'+suburb,unit:parts[1].replace(/^0+(?=\d)/,''),label:street+', '+suburb};
}

export function sameBuilding(a,b){
 const left=complexAddress(a),right=complexAddress(b);
 return !!left&&left.key===right?.key&&left.unit!==right.unit;
}
export function streetDestination(value){
 return typeof value==='string'?value.replace(/^(?:(?:unit|apartment|apt\.?|suite|flat)\s*|u(?=\d))[a-z0-9.]+(?:\s*[,/]\s*|\s+)(?=\d)/i,'').replace(/^[a-z0-9.]+(?:\/[a-z0-9]+)?\s*\/\s*(?=\d)/i,''):value;
}
