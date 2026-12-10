import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  safeEqualStrings,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './auth.ts';

test('hashPassword and verifyPassword validate matching passwords and reject mismatches', () => {
  const hash = hashPassword('SampleTeamPass!99');
  assert.equal(verifyPassword('SampleTeamPass!99', hash), true);
  assert.equal(verifyPassword('WrongPass', hash), false);
  assert.equal(verifyPassword('SampleTeamPass!99', 'malformed'), false);
});

test('signSessionToken and verifySessionToken validate authentic tokens and reject tampered or expired tokens', () => {
  const secret = 'test-signing-secret-12345';
  const token = signSessionToken({ username: 'AeroLaunch', role: 'Admin' }, secret, 60_000);
  const verified = verifySessionToken(token, secret);
  assert.ok(verified);
  assert.equal(verified.username, 'AeroLaunch');
  assert.equal(verified.role, 'Admin');

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(verifySessionToken(tampered, secret), null);
  assert.equal(verifySessionToken(token, 'different-secret'), null);

  const expired = signSessionToken({ username: 'AeroLaunch', role: 'Admin' }, secret, -1000);
  assert.equal(verifySessionToken(expired, secret), null);
});

test('safeEqualStrings compares strings in constant time', () => {
  assert.equal(safeEqualStrings('AeroLaunch', 'AeroLaunch'), true);
  assert.equal(safeEqualStrings('AeroLaunch', 'aerolaunch'), false);
});
