import { beginSetup } from '@/lib/habitat-invitations.mjs';
import { habitatWorkspace } from '@/lib/habitat-workspace.mjs';
import { habitatGmailStage, habitatGmailQueue } from '@/lib/habitat-gmail.mjs';
import { habitatTransitLookup } from '@/lib/habitat-transit-endpoint.mjs';
import { playwithWorkspace } from '@/lib/playwith-workspace.mjs';
import { elsewhereJourneys } from '@/lib/elsewhere-journeys.mjs';
import { elsewhereWorkspace } from '@/lib/elsewhere-workspace.mjs';
import { isMoshFeedAction, moshWorkspace } from '@/lib/mosh-workspace.mjs';
import { bulletTaskChange, sharedChecklist } from '@/lib/bullet-tasks.mjs';
import { bulletJournal } from '@/lib/bullet-journal.mjs';
import { createHash, randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { projectFiles } from '@/lib/project-files.server';
import { createEmptyWorkspace, validateWorkspace } from '@/lib/local-core.mjs';
import { BULLET_ORIGIN, MOSH_ORIGIN, ELSEWHERE_ORIGIN, PLAYWITH_ORIGIN, HABITAT_ORIGIN, corsHeaders } from '@/lib/origins.mjs';

const accessCookie = 'hyper_access';
const refreshCookie = 'hyper_refresh';
const workspacePath = '/api/workspace';
const productionConfirmationUrl = 'https://hyper.jesicat.online/settings';

function confirmationRedirect(request: NextRequest) {
  if (process.env.VERCEL_ENV === 'production') return productionConfirmationUrl;
  if (process.env.VERCEL_ENV === 'preview') {
    const branchUrl = process.env.VERCEL_BRANCH_URL;
    return branchUrl ? `https://${branchUrl}/settings` : productionConfirmationUrl;
  }
  return new URL('/settings', request.nextUrl.origin).toString();
}
const fields = 'revision,data';
const maxWorkspaceBytes = 3_000_000;

type Session = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};
type User = { sub: string; email?: string; is_anonymous?: boolean };
type Provider = { url: string; key: string };

function provider(): Provider | null {
  const url = process.env.HYPER_SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.HYPER_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function sessionCookies(response: NextResponse, session?: Session) {
  const settings = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const, path: workspacePath };
  response.cookies.set(accessCookie, session?.access_token ?? '', { ...settings, maxAge: session?.expires_in ?? 0 });
  response.cookies.set(refreshCookie, session?.refresh_token ?? '', { ...settings, maxAge: session ? 60 * 60 * 24 * 30 : 0 });
  return response;
}

function requestProvider(config: Provider, path: string, options: RequestInit = {}, token?: string) {
  const headers = new Headers(options.headers);
  headers.set('apikey', config.key);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(config.url + path, { ...options, headers, cache: 'no-store', signal: AbortSignal.timeout(10000) });
}

// Reads the user ID from the access token WITHOUT verifying its signature. That is
// safe only because the ID is never trusted on its own: every Supabase request below
// sends the same token, and Supabase verifies it and applies row-level security, so a
// forged token is rejected. Do not use these claims for any decision that is not
// re-checked by Supabase.
function claims(token: string): User | null {
  try {
    const value = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    return typeof value.sub === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value.sub) ? value : null;
  } catch {
    return null;
  }
}

async function sessionFor(config: Provider, request: NextRequest) {
  const access = request.cookies.get(accessCookie)?.value;
  if (access) return { access, refresh: undefined };
  const refreshToken = request.cookies.get(refreshCookie)?.value;
  if (!refreshToken) return { access: undefined, refresh: undefined };

  const result = await requestProvider(config, '/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (result.status === 400 || result.status === 401 || result.status === 403) {
    return { access: undefined, refresh: undefined };
  }
  if (!result.ok) throw new Error('Supabase session refresh failed');
  const refresh: Session = await result.json();
  return { access: refresh.access_token, refresh };
}

const feedOrigin='https://feed.jesicat.online';
async function handle(request: NextRequest) {
  const config = provider();
  const origin = request.headers.get('origin');
  const query = request.nextUrl.searchParams;
  if(query.has('reset-agenda')){
    if (request.method!=='GET'||origin||request.headers.get('sec-fetch-site')!=='same-origin'||query.size!==1)
      return json({error:'Open Life Reset directly.'},403);
    if(!config)return json({error:'Unavailable.'},503);
    const {access,refresh}=await sessionFor(config,request);
    const user=access&&claims(access);
    if(!access||!user||user.is_anonymous)return json({error:'Sign in to Hyper.'},401);
    const response=await requestProvider(config,'/rest/v1/rpc/habitat_workspace_read',{method:'POST',body:'{}'},access);
    if(!response.ok)return json({error:'Habitat unavailable.'},502);
    const [workspace]=await response.json();
    type Visit={date:string;start:string;end:string;intention:string;availability:string};
    type Property={id:string;address:string;suburb:string;favourite:boolean;listingStatus:string;application:string;inspections:Visit[]};
    const properties:Property[]=workspace?.data?.properties??[];
    const active=properties.filter(p=>!['leased','withdrawn','unavailable','archived','rejected'].includes(String(p.listingStatus).toLowerCase()));
    const result=json({userId:user.sub,available:!!workspace,
      count:active.length,favourites:active.filter(p=>p.favourite).length,
      applications:active.filter(p=>p.application&&p.application!=='Not started').map(p=>({id:p.id,address:p.address,stage:p.application})),
      visits:active.flatMap(p=>(p.inspections??[]).filter(i=>i.availability==='Scheduled'&&!['Declined','Skip','Not attending'].includes(i.intention)).map(i=>({
        id:p.id,address:p.address,suburb:p.suburb,favourite:p.favourite,date:i.date,start:i.start,end:i.end,intention:i.intention
      })))});
    return refresh?sessionCookies(result,refresh):result;
  }
  if (origin === feedOrigin || query.has('feed')) {
    const sharedRead = !origin && request.headers.get('sec-fetch-site') === 'same-origin' && request.method === 'GET';
    if ((!sharedRead && origin !== feedOrigin) || query.get('feed') !== '1' || query.size !== 1)
      return json({error:'Open the Feed kitchen.'},403);
    if (!config) return json({error:'Account unavailable.'},503);
    const {access,refresh}=await sessionFor(config,request);
    const user=access && claims(access);
    if (!access || !user || user.is_anonymous) return json({mode:'sign-in'},401);
    const saving=request.method==='POST';
    const body=saving ? await request.json().catch(()=>null) : null;
    if (saving && (body?.action!=='save-kitchen' || typeof body.id!=='string' ||
        !Number.isSafeInteger(body.revision) || body.revision<0 || body.state?.version!==1 ||
        !['items','recipes','lots','meals','plans','events'].every(k=>Array.isArray(body.state[k]))))
      return json({error:'Invalid kitchen update.'},400);
    const reply=await requestProvider(config,saving?'/rest/v1/rpc/save_kitchen':'/rest/v1/rpc/open_kitchen',{
      method:'POST',body:JSON.stringify(saving?{p_id:body.id,p_revision:body.revision,p_state:body.state}:{})
    },access);
    const result=reply.ok ? json(await reply.json()) :
      json({error:'Kitchen unavailable or changed. Refresh before saving.'},reply.status===401?401:409);
    return refresh?sessionCookies(result,refresh):result;
  }
  // Exact origin + exact action: Habitat can never access general Hyper records.
  const fromHabitat = request.headers.get('origin') === HABITAT_ORIGIN;
  const habitat = request.nextUrl.searchParams.get('habitat') === '1';
  if (fromHabitat || request.nextUrl.searchParams.has('habitat')) {
    if (!fromHabitat || !habitat || request.nextUrl.searchParams.size !== 1) return json({ error: 'Use the Habitat account endpoint.' }, 403);
    if (!config) return json({error:'Jesicat account sync is temporarily unavailable.'},503);
    const {access,refresh} = await sessionFor(config,request);
    const user = access && claims(access);
    if (!access || !user || user.is_anonymous === true) return sessionCookies(json({app:'habitat',mode:'sign-in'},401));
    const respond = (payload:unknown,status=200) => refresh ? sessionCookies(json(payload,status),refresh) : json(payload,status);
    const body = request.method === 'POST' ? await request.json().catch(()=>null) : null;
    if(body?.operation==='buddy' && ['setup','setup-report'].includes(body.action) && body.userId===user.sub){
      if(process.env.VERCEL_ENV!=='production')return respond({app:'habitat',error:'Use production Habitat.'},403);
      try{
        const setup=await beginSetup(user,(path:string,options?:RequestInit)=>requestProvider(config,path,options,access),body.action==='setup-report');
        const result=respond({app:'habitat',url:setup.url});
        result.cookies.set('__Host-buddySetup',setup.cookie,{secure:true,httpOnly:true,sameSite:'lax',path:'/',maxAge:600});
        return result;
      }catch{return respond({app:'habitat',error:'Only the verified Habitat owner can connect the invitation sender. Check your session and retry.'},403)}
    }
    if (body?.operation === 'gmail-queue') return habitatGmailQueue(user,(path:string,options?:RequestInit)=>requestProvider(config,path,options,access),respond);
    if (body?.operation === 'gmail-stage') return habitatGmailStage(user,(path:string,options?:RequestInit)=>requestProvider(config,path,options,access),respond);
    if (body?.operation === 'transit-lookup') return habitatTransitLookup(body,(path:string,options?:RequestInit)=>requestProvider(config,path,options,access),respond,process.env.TFNSW_API_KEY);
    return habitatWorkspace(request.method,body,(path:string,options?:RequestInit)=>requestProvider(config,path,options,access),respond,user);
  }
  const fromPlayWith = request.headers.get('origin') === PLAYWITH_ORIGIN;
  const playwith = request.nextUrl.searchParams.get('playwith') === '1';
  if (fromPlayWith || playwith) {
    if (!fromPlayWith || !playwith || request.nextUrl.searchParams.size !== 1) return json({error:'Use the Play With account endpoint.'},403);
    if (!config) return json({error:'Jesicat account sync is temporarily unavailable.'},503);
    const {access,refresh} = await sessionFor(config,request);
    const user = access && claims(access);
    if (!access || !user) return sessionCookies(json({mode:'sign-in'},401));
    const respond = (payload:unknown,status=200) => refresh ? sessionCookies(json(payload,status),refresh) : json(payload,status);
    const body = request.method === 'POST' ? await request.json().catch(()=>null) : null;
    return playwithWorkspace(request.method,body,(path:string,options?:RequestInit)=>requestProvider(config,path,options,access),respond,user);
  }
  const fromElsewhere = request.headers.get('origin') === ELSEWHERE_ORIGIN;
  const elsewhere = request.nextUrl.searchParams.get('elsewhere') === '1';
  if (fromElsewhere || elsewhere) {
    if (!fromElsewhere || !elsewhere || request.nextUrl.searchParams.size !== 1) {
      return json({ error: 'Use the Elsewhere account endpoint.' }, 403);
    }
    if (!config) return json({ error: 'Jesicat account sync is temporarily unavailable.' }, 503);
    const { access, refresh } = await sessionFor(config, request);
    const user = access && claims(access);
    if (!access || !user) return sessionCookies(json({ mode: 'sign-in' }, 401));
    const respond = (payload: unknown, status = 200) =>
      refresh ? sessionCookies(json(payload, status), refresh) : json(payload, status);
    const body = request.method === 'POST' ? await request.json().catch(() => null) : null;
    const send = (path: string, options?: RequestInit) => requestProvider(config, path, options, access);
    if (['bullet-visit', 'weather-history'].includes(body?.action)) {
      return elsewhereJourneys(body, send, respond, user);
    }
    return elsewhereWorkspace(request.method, body, send, respond, user);
  }
  const fromBullet = request.headers.get('origin') === BULLET_ORIGIN;
  const fromMosh = request.headers.get('origin') === MOSH_ORIGIN;
  const mosh = request.nextUrl.searchParams.get('mosh') === '1';
  if(fromMosh && (!mosh || request.nextUrl.searchParams.has('assets') || request.nextUrl.searchParams.has('journal'))) return json({error:'Use the Mosh Moth endpoint.'},403);
  if (fromBullet && (request.nextUrl.searchParams.get('connection') !== 'bullet' || request.nextUrl.searchParams.has('assets'))) return json({error:'Use the Bullet connection endpoint.'},403);
  if (request.method === 'POST') {
    const origin = request.headers.get('origin');
    if (!fromBullet && !fromMosh && origin !== request.nextUrl.origin && origin !== `https://${request.headers.get('host')}`) {
      return json({ error: 'Open Hyper directly to make this change.' }, 403);
    }
  }
  if (request.nextUrl.searchParams.has('assets')) {
    if (!config) return json({ error: 'Sign in to use project files.' }, 401);
    const { access, refresh } = await sessionFor(config, request);
    const user = access && claims(access);
    if (!access || !user) return json({ error: 'Sign in to use project files.' }, 401);
    return projectFiles(request, user.sub, (path, options) => requestProvider(config, path, options, access),
      (body, status) => refresh ? sessionCookies(json(body, status), refresh) : json(body, status));
  }
  const body = request.method === 'POST' ? await request.json().catch(() => null) : null;
  const action = request.method === 'GET' ? 'read' : body?.action;
  if (isMoshFeedAction(action) && (!fromMosh || !mosh)) return json({error:'Use the Mosh Moth endpoint.'},403);
  if(fromMosh && !isMoshFeedAction(action) && !['read','mosh-catalogue','mosh-write','mosh-file-upload','mosh-file-download'].includes(action)) return json({error:'Open Jesicat account settings in HYPER for this action.'},403);
  if (fromBullet && !['read','bullet-complete','bullet-sync','bullet-disconnect','bullet-journal-write'].includes(action)) return json({error:'This operation is unavailable to Bullet.'},403);
  if (action === 'sign-out') {
    const access = config ? (await sessionFor(config, request)).access : undefined;
    if (config && access) {
      const result = await requestProvider(config, '/auth/v1/logout?scope=local', { method: 'POST' }, access);
      if (!result.ok && result.status !== 401 && result.status !== 403) {
        return json({ error: 'Sign-out could not reach your account. Try again.' }, 502);
      }
    }
    return sessionCookies(json({ ok: true }));
  }
  if (!config) return action === 'read'
    ? json({ mode: 'device', configured: false })
    : json({ error: 'Account sync is awaiting setup.' }, 503);

  if (action === 'request-password-reset') {
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    if (!email || email.length > 320 || !email.includes('@')) {
      return json({ error: 'Enter a valid account email address.' }, 400);
    }
    // Use the same allowlisted Settings URL as email confirmation.
    // Do not disclose whether the email belongs to an account.
    const result = await requestProvider(config, '/auth/v1/recover?redirect_to=' + encodeURIComponent(confirmationRedirect(request)), {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    if (result.status === 429) return json({ error: 'Too many reset requests. Please try again later.' }, 429);
    if (!result.ok) return json({ error: 'Password recovery is temporarily unavailable. Try again later.' }, 502);
    return json({ ok: true });
  }

  if (action === 'reset-password') {
    const token = body?.accessToken;
    const password = body?.password;
    if (typeof token !== 'string' || token.length < 20 || token.length > 8192 ||
      typeof password !== 'string' || password.length < 8 || password.length > 1024) {
      return json({ error: 'Enter a new password with at least 8 characters using a valid reset link.' }, 400);
    }
    // The recovery email gives the browser a short-lived bearer token in its URL fragment.
    // Supabase validates that token; never turn it into Hyper's account cookies.
    const result = await requestProvider(config, '/auth/v1/user', {
      method: 'PUT',
      body: JSON.stringify({ password }),
    }, token);
    if (result.status === 429) return json({ error: 'Too many attempts. Please try again later.' }, 429);
    if (!result.ok) {
      const error = await result.json().catch(() => null);
      if (error?.error_code === 'weak_password') return json({ error: 'Choose a stronger password.' }, 400);
      if ([400, 401, 403, 422].includes(result.status)) return json({ error: 'This recovery link is invalid or expired. Request another reset email.' }, 401);
      return json({ error: 'Could not change the password right now. Try again later.' }, 502);
    }
    return json({ ok: true });
  }

  if (action === 'sign-in' || action === 'create-account') {
    if (typeof body.email !== 'string' || typeof body.password !== 'string'
      || body.email.length > 320 || body.password.length > 1024) {
      return json({ error: 'Enter your account email and password.' }, 400);
    }
    const credentials = { email: body.email.trim(), password: body.password };
    if (action === 'create-account') {
      if (!credentials.email || credentials.password.length < 8) {
        return json({ error: 'Enter your email and a password with at least 8 characters.' }, 400);
      }
      // Verification is followed by a separate password sign-in. A PKCE challenge
      // keeps session tokens out of the confirmation URL.
      const verifier = randomBytes(32).toString('base64url');
      const result = await requestProvider(config, '/auth/v1/signup?redirect_to=' + encodeURIComponent(confirmationRedirect(request)), {
        method: 'POST',
        body: JSON.stringify({
          ...credentials,
          code_challenge: createHash('sha256').update(verifier).digest('base64url'),
          code_challenge_method: 's256',
        }),
      });
      if (result.status === 429) return json({ error: 'Email confirmation is rate limited. Try again later.' }, 429);
      if (!result.ok) {
        const error = await result.json().catch(() => null);
        if (error?.error_code === 'email_address_not_authorized') {
          return json({ error: 'Use the email address on your Jesicat Platform account for confirmation.' }, 400);
        }
        if (error?.error_code === 'weak_password') return json({ error: 'Choose a stronger password.' }, 400);
        if (error?.error_code !== 'user_already_exists') return json({ error: 'Account creation is unavailable. Check your email or try again later.' }, 400);
      }
      return json({ ok: true });
    }

    const result = await requestProvider(config, '/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    if (result.status === 429) return json({ error: 'Too many sign-in attempts. Try again shortly.' }, 429);
    if (result.status === 400 || result.status === 401 || result.status === 403) {
      return json({ error: 'Sign-in failed. Check your account email and password.' }, 401);
    }
    if (!result.ok) throw new Error('Supabase sign-in failed');
    return sessionCookies(json({ ok: true }), await result.json());
  }

  if (!isMoshFeedAction(action) && !['master-profile','read','write','bullet-complete','bullet-sync','bullet-disconnect','bullet-journal-write','mosh-catalogue','mosh-write','mosh-file-upload','mosh-file-download'].includes(action)) return json({ error: 'Unknown workspace action.' }, 400);
  const { access, refresh } = await sessionFor(config, request);
  const user = access && claims(access);
  if (!access || !user) {
    return action === 'read'
      ? sessionCookies(json({ mode: 'device', configured: true }))
      : json({ error: 'Sign in again before saving changes.' }, 401);
  }

  const respond = (payload: unknown, status = 200) => {
    const response = json(payload, status);
    return refresh ? sessionCookies(response, refresh) : response;
  };
  if(mosh) return moshWorkspace(body,(path: string,options?: RequestInit)=>requestProvider(config,path,options,access),respond,user.sub,{bullet:fromBullet,providerUrl:config.url});
  if (request.nextUrl.searchParams.has('journal')) {
    return bulletJournal(request,body,(path,options)=>requestProvider(config,path,options,access),respond,user.sub);
  }
  if(action==='master-profile'){
    if(body.userId!==user.sub || user.is_anonymous===true || request.nextUrl.search) return respond({error:'Reopen your account.'},403);
    const res=await requestProvider(config,'/rest/v1/rpc/hyper_master_profile',{method:'POST',body:JSON.stringify({changes:body.changes??null})},access);
    if(!res.ok)return respond({error:'Could not access profile.'},400);
    return respond(await res.json());
  }
  const table = '/rest/v1/hyper_workspaces';
  const ownerFilter = `user_id=eq.${user.sub}`;
  if (action === 'read') {
    const result = await requestProvider(config, `${table}?select=${fields}&${ownerFilter}`, {}, access);
    if (result.status === 401) return sessionCookies(json({ mode: 'device', configured: true }));
    if (!result.ok) throw new Error('Supabase workspace read failed');
    const [row] = await result.json();
    if (request.nextUrl.searchParams.get('connection') === 'bullet') {
      const workspace = validateWorkspace(row?.data ?? createEmptyWorkspace());
      const grant = workspace.user_preferences.find(item => item.bullet_connection === true);
      if (!grant) return respond({ connected: false });
      const selected = new Set(Array.isArray(grant.bullet_projects) ? grant.bullet_projects : []);
      const projects = workspace.projects.filter(project => selected.has(project.id));
      return respond({
        connected: true,
        accountId: user.sub,
        canComplete: grant.bullet_write === true,
        canShare: grant.bullet_receive === true,
        bulletTasks: grant.bullet_receive === true ? grant.bullet_tasks ?? [] : [],
        projects: projects.map(({id,name,next_action,slug}) => ({id,name,next_action,slug})),
        tasks: workspace.tasks.filter(task => selected.has(task.project_id))
          .map(({id,title,status,due_date,project_id}) => ({id,title,status,due_date,project_id})),
        checklist: sharedChecklist(workspace.checklist, grant),
      });
    }
    return respond({
      mode: 'account',
      userId: user.sub,
      email: user.email,
      revision: row?.revision ?? null,
      data: row?.data ?? createEmptyWorkspace(),
    });
  }

  if (action === 'bullet-complete' || action === 'bullet-sync' || action === 'bullet-disconnect') {
    const current = await requestProvider(config, `${table}?select=${fields}&${ownerFilter}`, {}, access);
    if (!current.ok) return respond({error:'Could not load tasks.'},502);
    const [row] = await current.json();
    if (!row) return respond({error:'Workspace unavailable.'},404);
    let updated;
    try {
      if(action === 'bullet-disconnect') {
        updated = validateWorkspace(row.data);
        for (const preference of updated.user_preferences) {
          preference.bullet_journal=false; preference.bullet_connection=false; preference.bullet_write=false; preference.bullet_receive=false; preference.bullet_tasks=[];
        }
      } else updated = bulletTaskChange(row.data, body);
    }
    catch (error) { return respond({error:error instanceof Error ? error.message : 'Task update failed.'},400); }
    const result = await requestProvider(config, `${table}?select=revision&${ownerFilter}&revision=eq.${row.revision}`, {
      method:'PATCH',headers:{Prefer:'return=representation'},
      body:JSON.stringify({data:updated,revision:row.revision+1}),
    },access);
    if (!result.ok) return respond({error:'Could not save tasks.'},502);
    const rows=await result.json();
    return rows.length ? respond({ok:true}) : respond({error:'Tasks changed. Refresh and try again.'},409);
  }
  if (body.userId !== user.sub) return respond({ error: 'The active account changed. Reopen your workspace and try again.' }, 409);
  const revision = body.revision;
  if (revision !== null && (!Number.isSafeInteger(revision) || revision < 1)) {
    return respond({ error: 'The saved version number is invalid.' }, 400);
  }
  let data;
  try {
    data = validateWorkspace(body.data);
  } catch {
    return respond({ error: 'The workspace data is invalid.' }, 400);
  }
  if (Buffer.byteLength(JSON.stringify(data)) > maxWorkspaceBytes) {
    return respond({ error: 'This workspace is too large to sync. Export a backup from Settings.' }, 413);
  }

  const row = { data, revision: (revision ?? 0) + 1 };
  const result = await requestProvider(config, revision === null
    ? `${table}?select=revision`
    : `${table}?select=revision&${ownerFilter}&revision=eq.${revision}`, {
    method: revision === null ? 'POST' : 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(revision === null ? { ...row, user_id: user.sub } : row),
  }, access);
  const conflict = () => respond({ error: 'This workspace changed on another device. Refresh your records before trying again.' }, 409);
  if (result.status === 409) return conflict();
  if (result.status === 401) return respond({ error: 'Sign in again before saving changes.' }, 401);
  if (!result.ok) throw new Error('Supabase workspace write failed');
  const [saved] = await result.json();
  return saved ? respond({ ok: true }) : conflict();
}

function withCors(response: NextResponse, request: NextRequest) {
  if (request.headers.get('origin')===feedOrigin && request.nextUrl.searchParams.get('feed')==='1') {
    response.headers.set('Access-Control-Allow-Origin',feedOrigin);
    response.headers.set('Access-Control-Allow-Credentials','true');
    response.headers.set('Vary','Origin');
    return response;
  }
  for (const [name, value] of Object.entries(corsHeaders(request.headers.get('origin')))) {
    response.headers.set(name, value);
  }
  return response;
}

async function workspace(request: NextRequest) {
  try {
    return withCors(await handle(request), request);
  } catch {
    return withCors(json({ error: 'Account sync is unavailable. Try again shortly.' }, 502), request);
  }
}
export { workspace as GET, workspace as POST };


