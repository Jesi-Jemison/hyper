import type { DataState } from './models';
import { validateWorkspace } from './local-core.mjs';

export type WorkspaceAccess = { mode: 'device'; configured: boolean }
  | { mode: 'account'; userId: string; email?: string; revision: number | null; data: DataState };

async function workspaceRequest(body?: Record<string, unknown>) {
  const result = await fetch('/api/workspace', body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  } : { cache: 'no-store' });
  const payload = await result.json();
  if (!result.ok) throw new Error(payload.error ?? 'Could not reach your Hyper account.');
  return payload;
}

export async function workspaceAccess(): Promise<WorkspaceAccess> {
  const access: WorkspaceAccess = await workspaceRequest();
  return access.mode === 'account' ? { ...access, data: validateWorkspace(access.data) } : access;
}

export const signInToWorkspace = (email: string, password: string) =>
  workspaceRequest({ action: 'sign-in', email, password });

export const createWorkspaceAccount = (email: string, password: string) =>
  workspaceRequest({ action: 'create-account', email, password });

export const requestWorkspacePasswordReset = (email: string) =>
  workspaceRequest({ action: 'request-password-reset', email });

export const resetWorkspacePassword = (accessToken: string, password: string) =>
  workspaceRequest({ action: 'reset-password', accessToken, password });

export const signOutOfWorkspace = () => workspaceRequest({ action: 'sign-out' });

export const writeAccountWorkspace = (access: Extract<WorkspaceAccess, { mode: 'account' }>, data: DataState) =>
  workspaceRequest({ action: 'write', userId: access.userId, revision: access.revision, data });
