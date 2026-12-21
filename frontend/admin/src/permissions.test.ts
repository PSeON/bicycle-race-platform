import { expect, it } from 'vitest';
import { teams } from '~/entityKinds';
import { canManageRaces, canRecordResults, whyLocked } from '~/permissions';

it('keeps running a race and recording its results apart, except for the administrator', () => {
  expect([canManageRaces('organiser'), canRecordResults('organiser')]).toEqual([true, false]);
  expect([canManageRaces('commissaire'), canRecordResults('commissaire')]).toEqual([false, true]);
  expect([canManageRaces('admin'), canRecordResults('admin')]).toEqual([true, true]);
});

it('explains why a shared team cannot be changed', () => {
  expect(whyLocked(teams, { canChange: false })).toContain('This team');
  expect(whyLocked(teams, { canChange: true })).toBeNull();
  expect(whyLocked(teams, undefined)).toBeNull();
});
