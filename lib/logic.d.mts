export function todayInZone(date?: Date, zone?: string): string;
export function isOverdue(date: string | null | undefined, today: string): boolean;
export function priorityScore(item: {priority?: string; due_date?: string | null; status?: string}, today: string): number;
export function nextUp<T extends {priority?: string; due_date?: string|null;status:string}>(tasks: T[], today: string, limit?: number): T[];
export function wouldCreateCycle(edges: {task_id:string; depends_on_task_id:string}[], taskId:string, dependsOn:string): boolean;
export function makeResumePack(project: import('./models').Project, records: import('./models').DataState): string;
export function previewCandidates(candidates: Record<string,unknown>[], existing: {name:string;known_aliases?:string}[]): Record<string,unknown>[];
export function parseCsv(input: string): Record<string,string>[];
export function exportProjectsCsv(projects: import('./models').Project[]): string;
export function shiftCalendarDate(date: string | null | undefined, days: number): string | null;

export function dailyPriorities(tasks: import("./models").Task[], today: string): Record<"overdue"|"due"|"blocked"|"waiting"|"next", import("./models").Task[]>;
