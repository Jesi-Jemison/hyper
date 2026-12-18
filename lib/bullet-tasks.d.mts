import type {DataState} from './models';
export function bulletTaskChange(input:DataState,command:Record<string,unknown>):DataState;

export function sharedChecklist(items:DataState['checklist'],grant:Record<string,unknown>):Pick<import('./models').ChecklistItem,'id'|'title'|'done'|'list'>[];
