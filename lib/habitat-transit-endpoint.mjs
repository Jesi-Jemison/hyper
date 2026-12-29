import {calculateJourney} from './habitat-transport.mjs';

// send uses the current access token; the RPC validates the token and enforces RLS.
export async function habitatTransitLookup(body,send,respond,apiKey,fetchImpl=fetch){
 if(typeof body?.propertyId!=='string'||!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(body.propertyId)||typeof body.date!=='string'||!/^\d{8}$/.test(body.date))return respond({app:'habitat',error:'Invalid journey request.'},400);
 const result=body.invite?await send('/rest/v1/rpc/habitat_buddy',{method:'POST',body:JSON.stringify({request:{action:'open',workspace:body.workspace,invite:body.invite}})}):await send('/rest/v1/rpc/habitat_workspace_read',{method:'POST',body:'{}'});
 if(result.status===401||result.status===403)return respond({app:'habitat',error:'Sign in through Hyper.'},401);
 if(!result.ok)return respond({app:'habitat',error:'Workspace could not be loaded.'},502);
 const rows=body.invite?[await result.json()]:await result.json();
 if(!Array.isArray(rows?.[0]?.data?.properties)||!rows[0].data.properties.some(p=>p?.id===body.propertyId))return respond({app:'habitat',journey:{status:'unavailable',reason:'property-not-found'}});
 // The RPC enforces a shared, atomic per-account and global quota. Fail closed.
 const quota=await send('/rest/v1/rpc/habitat_transit_quota',{method:'POST',body:'{}'});
 if(!quota.ok)return respond({app:'habitat',error:'Transport checks are temporarily unavailable.'},503);
 if(await quota.json()!==true)return respond({app:'habitat',error:'Transport check limit reached. Please try again later.'},429);
 try{
  const journey=await calculateJourney({workspace:rows?.[0]?.data,propertyId:body.propertyId,date:body.date,apiKey,fetchImpl});
  return respond({app:'habitat',journey});
 }catch{
  return respond({app:'habitat',error:'Transport provider is unavailable. Try again later.'},502);
 }
}
