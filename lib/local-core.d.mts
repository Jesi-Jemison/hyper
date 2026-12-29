import type { DataState } from './models';
export const COLLECTION_KEYS:ReadonlyArray<keyof DataState>;
export const TABLE_COLLECTION:Readonly<Record<string,keyof DataState>>;
export function createEmptyWorkspace():DataState;
export function validateWorkspace(data:unknown):DataState;
export function parseBackup(raw:unknown):DataState;
export function makeBackup(data:DataState):{format:'hyper-export';version:1;app:'hyper';storage:'indexeddb';exported_at:string;data:DataState};
export function upsertSnapshot(data:DataState,table:string,values:Record<string,unknown>,existingId?:string|null):DataState;
export function deleteSnapshot(data:DataState,table:string,id:string):DataState;
export function importCandidatesSnapshot(data:DataState,rows:Record<string,unknown>[],sourceName:string,checksum:string):{data:DataState;added:number;skipped:number;alreadyImported:boolean};
export function isAccessibilityLab(data:DataState):boolean;
export function previewBackupMerge(current:DataState,incoming:DataState):{
  data:DataState;
  changes:{collection:keyof DataState;added:number;duplicates:number;conflicts:number}[];
};
export function moveTaskSnapshot(data:DataState,taskId:string,status:import('./models').TaskStatus,beforeId?:string|null):DataState;

export type ChecklistChange =
  | { type:'quest';action:import('./side-quests.mjs').QuestAction }
  | { type: 'add'; title: string; list: 'quick' | 'mistress' }
  | { type: 'toggle' | 'mistress'; id: string }
  | { type: 'reorder'; id: string; direction: -1 | 1 }
  | { type: 'project'; id: string; projectId: string };
export function changeChecklistSnapshot(data: DataState, change: ChecklistChange): DataState;

export function assertReviewedRecord(data:DataState, table:string, id:string, reviewed:unknown):void;
