import { NextResponse, type NextRequest } from 'next/server';
import { finishSetup } from '@/lib/habitat-invitations.mjs';

export async function GET(request:NextRequest){
 let status='failed';
 try {
  await finishSetup(request.cookies.get('__Host-buddySetup')?.value??'',request.nextUrl.searchParams);
  status='connected';
 }catch{ /* Never echo OAuth codes, credentials or provider errors. */ }
 const response=NextResponse.redirect('https://habitat.jesicat.online/?sender='+status+'#settings');
 response.headers.set('Cache-Control','no-store');
 response.headers.set('Referrer-Policy','no-referrer');
 response.cookies.set('__Host-buddySetup','',{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:0});
 return response;
}
