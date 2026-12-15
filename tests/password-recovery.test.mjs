import test from 'node:test';
import assert from 'node:assert/strict';
import { recoveryAccessToken, validateRecoveryPasswords } from '../lib/password-recovery.mjs';

const recoveryToken = 'synthetic-test-recovery-access-token-value';

test('recognises Supabase implicit recovery callback and not sign-in callbacks', () => {
  assert.equal(recoveryAccessToken('#access_token=' + recoveryToken + '&type=recovery&expires_in=3600'), recoveryToken);
  assert.equal(recoveryAccessToken('#access_token=' + recoveryToken + '&type=signup'), null);
  assert.equal(recoveryAccessToken('#access_token=' + recoveryToken), null);
  assert.equal(recoveryAccessToken('#type=recovery'), null);
});

test('rejects malformed, oversized and missing recovery credentials', () => {
  for (const value of [null, undefined, '', 0, {}, '#type=recovery&access_token=short',
    '#type=recovery&access_token=' + 'a'.repeat(8193)]) {
    assert.equal(recoveryAccessToken(value), null);
  }
});

test('accepts URL-encoded tokens and ignores extraneous callback parameters', () => {
  const token = 'synthetic-test-token-with-special%chars';
  assert.equal(recoveryAccessToken('#error=not-used&access_token=' + encodeURIComponent(token) + '&type=recovery'), token);
});

test('requires matching new passwords and enforces backend password limits', () => {
  assert.equal(validateRecoveryPasswords('secure-test-2026', 'secure-test-2026'), null);
  assert.match(validateRecoveryPasswords('password1', 'password2'), /do not match/i);
  assert.match(validateRecoveryPasswords('short', 'short'), /between 8 and 1,024/);
  assert.match(validateRecoveryPasswords('a'.repeat(1025), 'a'.repeat(1025)), /between 8 and 1,024/);
  assert.match(validateRecoveryPasswords(null, null), /between 8 and 1,024/);
});

test('validation errors never echo the entered password', () => {
  const password = 'the-user-should-not-see-this-password';
  assert.equal(validateRecoveryPasswords(password, password + 'x').includes(password), false);
});
