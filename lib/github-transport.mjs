import {createHmac,timingSafeEqual,sign} from 'node:crypto';
import {prepareManifest,reconcileWorkspace} from './github-registration.mjs';

export function verifySignature(raw,signature,secret){
 if(!secret||!/^sha256=[0-9a-f]{64}$/.test(signature||''))return false;
 const expected='sha256='+createHmac('sha256',secret).update(raw).digest('hex');
 return timingSafeEqual(Buffer.from(expected),Buffer.from(signature));
}
export function appJwt(appId,privateKey,now=Date.now()){
 if(!/^\d+$/.test(String(appId)))throw new Error('Invalid GitHub App ID.');
 const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
 const time=Math.floor(now/1000);
 const head=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iat:time-60,exp:time+540,iss:appId});
 return head+'.'+sign('RSA-SHA256',Buffer.from(head),privateKey.replace(/\\n/g,'\n')).toString('base64url');
}
const payload=async response=>{
 if(!response.ok){const error=new Error('Integration provider returned '+response.status);error.status=response.status;throw error;}
 return response.json();
};
export function integrationConfig(env=process.env){
 const keys=['HYPER_GITHUB_APP_ID','HYPER_GITHUB_PRIVATE_KEY','HYPER_GITHUB_INSTALLATION_ID','HYPER_GITHUB_WEBHOOK_SECRET','HYPER_GITHUB_OWNER_ID','HYPER_REGISTRATION_OWNER_ID','HYPER_SUPABASE_URL','HYPER_SUPABASE_SERVICE_ROLE_KEY'];
 if(keys.some(key=>!env[key]))throw new Error('Central registration configuration is incomplete.');
 const config=Object.fromEntries(keys.map(key=>[key,env[key]]));
 if(!/^\d+$/.test(config.HYPER_GITHUB_INSTALLATION_ID)||!/^\d+$/.test(config.HYPER_GITHUB_OWNER_ID)||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(config.HYPER_REGISTRATION_OWNER_ID))throw new Error('Invalid integration identity configuration.');
 const url=new URL(config.HYPER_SUPABASE_URL);if(url.protocol!=='https:'||url.pathname!=='/'||url.search||url.hash||url.username||url.password)throw new Error('Invalid Supabase origin.');
 return config;
}
export async function installationClient(config,fetcher=fetch){
 const request=async(path,token,options={})=>payload(await fetcher('https://api.github.com'+path,{...options,headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',Authorization:'Bearer '+token,...options.headers},signal:AbortSignal.timeout(15000)}));
 const auth=await request('/app/installations/'+config.HYPER_GITHUB_INSTALLATION_ID+'/access_tokens',appJwt(config.HYPER_GITHUB_APP_ID,config.HYPER_GITHUB_PRIVATE_KEY),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({permissions:{contents:'read',metadata:'read'}})});
 return path=>request(path,auth.token);
}
export function workspaceStore(config,fetcher=fetch){
 const base=config.HYPER_SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/hyper_workspaces';
 const owner='user_id=eq.'+config.HYPER_REGISTRATION_OWNER_ID;
 const request=(url,options={})=>fetcher(url,{...options,headers:{apikey:config.HYPER_SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+config.HYPER_SUPABASE_SERVICE_ROLE_KEY,'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(15000)});
 return {
  async read(){const rows=await payload(await request(base+'?select=revision,data&'+owner));if(rows.length>1)throw new Error('Workspace identity is ambiguous.');return rows[0]||null;},
  async compareAndSwap(revision,data){
   const response=await request(base+(revision==null?'?select=revision':'?select=revision&'+owner+'&revision=eq.'+revision),{method:revision==null?'POST':'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({...(revision==null?{user_id:config.HYPER_REGISTRATION_OWNER_ID}:{}),revision:(revision??0)+1,data})});
   if(response.status===409)return false;
   return (await payload(response)).length===1;
  }
 };
}
export async function registerRepository(repositoryId,config,github,store){
 if(!Number.isSafeInteger(repositoryId)||repositoryId<1)throw new Error('Invalid repository ID.');
 const repository=await github('/repositories/'+repositoryId);
 if(repository.owner?.login!=='Jesi-Jemison'||String(repository.owner.id)!==config.HYPER_GITHUB_OWNER_ID||repository.id!==repositoryId)throw new Error('Repository is outside the authorised account.');
 if(repository.archived||repository.disabled||repository.is_template||['jesicat-standards','Jesi-Jemison'].includes(repository.name))return {status:'skipped',repositoryId};
 const branch=await github('/repos/'+repository.owner.login+'/'+repository.name+'/branches/'+encodeURIComponent(repository.default_branch));
 const commit=branch.commit?.sha;if(!/^[a-f0-9]{40}$/.test(commit||''))throw new Error('Invalid source commit.');
 let file;
 try{file=await github('/repos/'+repository.owner.login+'/'+repository.name+'/contents/project.yaml?ref='+commit);}
 catch(error){if(error.status===404)error.code='missing_manifest';throw error;}
 if(file.type!=='file'||file.encoding!=='base64'||file.size>65536)throw new Error('Unsupported manifest.');
 const manifest=prepareManifest(Buffer.from(file.content,'base64').toString('utf8'),repository);
 const result=await reconcileWorkspace(store,{repository,manifest,commit,ownerId:config.HYPER_REGISTRATION_OWNER_ID});
 return {status:result.created?'created':'updated',repositoryId,projectId:result.projectId,conflicts:result.conflicts};
}
export async function reconcileInstallation(config,github,store){
 const results=[];let page=1;
 for(;page<=100;page++){
  const batch=await github('/installation/repositories?per_page=100&page='+page);
  if(!Array.isArray(batch.repositories))throw new Error('Invalid repository list.');
  for(const repository of batch.repositories){
   try {results.push(await registerRepository(repository.id,config,github,store));}
   catch(error){results.push({status:error.code==='missing_manifest'?'missing_manifest':'failed',repositoryId:repository.id});}
  }
  if(batch.repositories.length<100)return {results,complete:true};
 }
 return {results,complete:false};
}
