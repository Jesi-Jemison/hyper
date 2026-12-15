export function playWithWorkspace<Result extends Response>(
  method: string,
  body: unknown,
  send: (path: string, options?: RequestInit) => Promise<Response>,
  respond: (payload: unknown, status?: number) => Result,
  user: { sub: string },
): Promise<Result>;
