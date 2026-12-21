import { expect, it } from 'vitest';
import type { AccountOutput } from '~shared/apiTypes';
import { listCommissaireChoices } from '~/raceAccess';

function account(id: number, name: string, changes: Partial<AccountOutput> = {}): AccountOutput {
  return {
    id,
    name,
    username: name.toLowerCase(),
    role: 'commissaire',
    isActive: true,
    mustChangePassword: false,
    ...changes,
  };
}

it('offers active commissaires, and keeps assigned ones who were deactivated', () => {
  const accounts = [
    account(1, 'Conrad'),
    account(2, 'Anna'),
    account(3, 'Olivia', { role: 'organiser' }),
    account(4, 'Bruno', { isActive: false }),
    account(5, 'Dora', { isActive: false }),
  ];
  expect(listCommissaireChoices([{ id: 4, name: 'Bruno' }], accounts)).toEqual([
    { id: 2, name: 'Anna', note: 'anna' },
    { id: 4, name: 'Bruno', note: 'Deactivated' },
    { id: 1, name: 'Conrad', note: 'conrad' },
  ]);
});
