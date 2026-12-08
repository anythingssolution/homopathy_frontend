import assert from 'node:assert/strict';
import test from 'node:test';
import { postalInput, postalCodeValid } from './postalCode';

test('India retains its six-digit PIN input and validation', () => {
  assert.equal(postalInput('49X20011', 'India'), '492001');
  assert.equal(postalCodeValid('492001', ' India '), true);
  assert.equal(postalCodeValid('49200', 'India'), false);
});

test('international and unrecorded countries preserve postal text and allow an empty postal code', () => {
  for (const [country, code] of [['United Kingdom', 'SW1A 1AA'], ['United States', '02110-1234'], ['', '00123'], ['Nepal', '']]) {
    assert.equal(postalInput(code, country), code);
    assert.equal(postalCodeValid(code, country), true);
  }
  assert.equal(postalCodeValid('A'.repeat(21), 'Canada'), false);
  assert.equal(postalCodeValid('K1A/0A9', 'Canada'), false);
});
