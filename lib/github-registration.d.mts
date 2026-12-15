import type { DataState } from './models';
export type GitHubRepository = { id:number;name:string;owner:{login:string;id?:number};created_at:string;description?:string|null;default_branch?:string };
export type RegistrationInput = { repository:GitHubRepository;manifest:Record<string,unknown>;ownerId:string;commit:string;now?:string };
export type RegistrationResult = {data:DataState;projectId:string;created:boolean;conflicts:string[]};
export function prepareManifest(raw:string,repository:GitHubRepository):Record<string,unknown>;
export function registerSnapshot(current:unknown,input:RegistrationInput):RegistrationResult;
export function reconcileWorkspace(store:{read:()=>Promise<{revision:number;data:unknown}|null>;compareAndSwap:(revision:number|null,data:unknown)=>Promise<boolean>},input:RegistrationInput,maxAttempts?:number):Promise<RegistrationResult&{attempts:number}>;
export const PHASES:string[];
