import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeNextPath } from './nextPath.ts';

// The only open-redirect guard on sign-in: every way to leave the origin must come back undefined.
test('safeNextPath refuses anything that can leave the origin', () => {
  for (const raw of [
    '//evil.com',
    '/\\evil.com',
    '/\t/evil.com',
    '/\n/evil.com',
    'https://evil.com',
    'evil.com',
    '',
    '/' + 'a'.repeat(512),
    undefined,
    null,
    42,
    ['/community'],
  ]) {
    assert.equal(safeNextPath(raw), undefined, JSON.stringify(raw));
  }
});

test('safeNextPath keeps same-origin paths with their query', () => {
  for (const raw of ['/', '/ko/community', '/community?scope=following&sort=week', '/' + 'a'.repeat(511)]) {
    assert.equal(safeNextPath(raw), raw);
  }
});
