import test from 'node:test';
import assert from 'node:assert/strict';
import { BULLET_ORIGIN, MOSH_ORIGIN, ELSEWHERE_ORIGIN, PLAY_WITH_ORIGIN, CROSS_ORIGINS, corsHeaders } from '../lib/origins.mjs';

test('known sibling apps get credentialed CORS headers echoing their own origin', () => {
  for (const origin of [BULLET_ORIGIN, MOSH_ORIGIN, ELSEWHERE_ORIGIN]) {
    assert.deepEqual(corsHeaders(origin), {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      Vary: 'Origin'
    });
  }
});

test('every other origin gets no CORS headers, including look-alikes', () => {
  for (const origin of [
    null, undefined, '', 'null', '*',
    'https://evil.example',
    'http://bullet.jesicat.online',
    'https://bullet.jesicat.online.evil.example',
    'https://bullet.jesicat.online/',
    'https://BULLET.jesicat.online',
    'https://elsewhere.jesicat.online.evil.example',
    'https://hyper.jesicat.online'
  ]) {
    assert.deepEqual(corsHeaders(origin), {}, String(origin));
  }
});

test('the allowlist is exactly the approved sibling apps', () => {
  assert.deepEqual(CROSS_ORIGINS, ['https://bullet.jesicat.online', 'https://mosh-moth.jesicat.online', 'https://elsewhere.jesicat.online']);
});

test('Play With CORS is opt-in and uses the exact production origin', () => {
  assert.deepEqual(corsHeaders(PLAY_WITH_ORIGIN), {});
  assert.equal(corsHeaders(PLAY_WITH_ORIGIN, true)['Access-Control-Allow-Credentials'], 'true');
  assert.deepEqual(corsHeaders(PLAY_WITH_ORIGIN + '.example.org', true), {});
});
