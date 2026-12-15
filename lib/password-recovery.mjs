/** Parse a Supabase recovery callback without retaining unrelated auth fragments. */
export function recoveryAccessToken(fragment) {
  if (typeof fragment !== 'string') return null;
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  if (params.get('type') !== 'recovery') return null;
  const token = params.get('access_token');
  return token && token.length >= 20 && token.length <= 8192 ? token : null;
}

/** Validate the new password fields before sending credentials to the server. */
export function validateRecoveryPasswords(password, confirmation) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 1024) {
    return 'Use a password between 8 and 1,024 characters.';
  }
  if (password !== confirmation) return 'The new passwords do not match.';
  return null;
}
