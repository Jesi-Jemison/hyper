import type { ChecklistItem, DataState, QuestList, QuestPreset, QuestSettings, QuestTimer } from './models';
export const LISTS: QuestList[];
export function defaults(): QuestSettings;
export function validateQuestItem(item:ChecklistItem):void;
export function validateQuestSettings(settings:QuestSettings):void;
export function remainingMs(timer:QuestTimer|null,now?:number):number;
export function todaysQuest(item:ChecklistItem,now?:number):boolean;
export function questDay(value:string|number):string;
export function questDayGroup(item:ChecklistItem,now?:number):'today'|'overdue'|'upcoming'|'completed';
export function taskFocusMinutes(settings:QuestSettings,id:string):number;
export function pace(settings:QuestSettings,items:ChecklistItem[],now?:number):{planned:number;completed:number;elapsed:number;expected:number;lag:number;hp:number;paused:boolean;active:boolean};
export function repeatDue(item:ChecklistItem,now?:number):boolean;
export function pendingQuestMaintenance(settings:QuestSettings,items:ChecklistItem[],now?:number):{timerId:string|null;repeatIds:string[]};
export type QuestAction =
 | {type:'maintain';timerId:string|null;repeatIds:string[]}
 | {type:'add';title:string;list:QuestList;estimate?:number}
 | {type:'edit';id:string;patch:Partial<{[K in keyof ChecklistItem]:ChecklistItem[K]|null}>}
 | {type:'schedule';id:string;when:'today'|'tomorrow'}
 | {type:'rollover'}
 | {type:'load-routine';list:QuestList}
 | {type:'remove';id:string}
 | {type:'move';id:string;beforeId:string;after?:boolean}
 | {type:'presets';presets:QuestPreset[]}
 | {type:'gamify';enabled:boolean}
 | {type:'plan'|'pause-plan'|'resume-plan'|'reset-plan'}
 | {type:'start-timer';kind:'focus'|'break';minutes:number;taskId?:string}
 | {type:'pause-timer'|'resume-timer'|'reset-timer'|'finish-timer';id:string};
export function applyQuestAction(data:DataState,action:QuestAction,now?:number):DataState;
export function questHistory(settings:QuestSettings,items:ChecklistItem[],now?:number,days?:number):{date:string;completed:number;estimatedMinutes:number;focusMinutes:number;sessions:number;xp:number}[];
