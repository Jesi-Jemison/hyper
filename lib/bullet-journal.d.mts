import type {NextRequest} from 'next/server';
export function bulletJournal(request:NextRequest,body:Record<string,unknown>|null,send:(path:string,options?:RequestInit)=>Promise<Response>,respond:(payload:unknown,status?:number)=>Response,owner:string):Promise<Response>;
