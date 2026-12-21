import { expect, test } from 'vitest';
import { describePenalty, formatDistance, formatRank } from '~/labels';

test('ranks have the right ending', () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map(formatRank)).toEqual([
    '1st',
    '2nd',
    '3rd',
    '4th',
    '11th',
    '12th',
    '13th',
    '21st',
    '22nd',
    '101st',
    '111th',
  ]);
});

test('amounts have their unit', () => {
  expect(formatDistance(176)).toBe('176.0 km');
  expect(describePenalty('time', 20)).toBe('20 seconds');
  expect(describePenalty('points', 10)).toBe('10 points');
});
