import { NextResponse, type NextRequest } from 'next/server';
import { authorizedCron, runHabitatGmailJob } from '@/lib/habitat-gmail-job.mjs';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 300;
export async function GET(request: NextRequest) {
  const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
  if(process.env.VERCEL_ENV!=='production'||!authorizedCron(request.headers.get('authorization'),process.env.CRON_SECRET))return reply({ok:false},401);
  try{return reply(await runHabitatGmailJob());}catch{return reply({ok:false,error:'Intake failed'},502);}
}
