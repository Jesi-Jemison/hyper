import type {DataState} from './models';
export type QuestsItem={id:string;key:string;title:string;description:string;status:string;priority:string;publicApproved:true};
export type QuestsFeed={format:'quests-roadmap';version:1;revision:string;reviewed:string;projects:{id:string;slug:string;name:string;aliases:string[];description:string;category:string;site_url?:string;items:QuestsItem[]}[]};
export type QuestsPreview={data:DataState;feed:QuestsFeed;addedProjects:number;addedFeatures:number;updatedFeatures:number;conflicts:string[]};
export function parseQuestsRoadmap(input:unknown):QuestsFeed;
export function previewQuestsRoadmap(workspace:DataState,input:unknown):QuestsPreview;
export function exportQuestsUpdates(workspace:DataState,input:unknown,ids:string[]):{format:string;version:number;base_revision:string;publication_approved:true;updates:{id:string;status:string}[]};
