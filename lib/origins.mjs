// Sibling Jesicat apps that may call the workspace API with the user's cookies.
export const BULLET_ORIGIN = 'https://bullet.jesicat.online';
export const MOSH_ORIGIN = 'https://mosh-moth.jesicat.online';
export const ELSEWHERE_ORIGIN = 'https://elsewhere.jesicat.online';
export const PLAY_WITH_ORIGIN = 'https://playwith.jesicat.online';
export const CROSS_ORIGINS = [BULLET_ORIGIN, MOSH_ORIGIN, ELSEWHERE_ORIGIN];

/**
 * CORS response headers for a request's Origin header. Only the known sibling
 * apps get credentialed access; every other origin gets no CORS headers.
 * @param {string | null | undefined} origin
 * @param {boolean} [playWithEnabled]
 * @returns {Record<string, string>}
 */
export function corsHeaders(origin, playWithEnabled = false) {
  if (!origin || (!CROSS_ORIGINS.includes(origin) && !(playWithEnabled && origin === PLAY_WITH_ORIGIN))) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    Vary: 'Origin'
  };
}
