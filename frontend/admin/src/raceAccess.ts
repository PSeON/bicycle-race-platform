import type { AccountOutput, RaceOutput } from '~shared/apiTypes';

export type CommissaireChoice = {
  readonly id: number;
  readonly name: string;
  /** Tells people with the same name apart, or says that the account is deactivated. */
  readonly note: string;
};

/**
 * Every active commissaire, and those of the race who were deactivated since. The latter must
 * stay visible, or saving another change would remove them without a word.
 */
export function listCommissaireChoices(
  assigned: RaceOutput['commissaires'],
  accounts: readonly AccountOutput[],
): CommissaireChoice[] {
  const active = accounts.filter(one => one.role === 'commissaire' && one.isActive);
  const activeIds = new Set(active.map(one => one.id));
  return [
    ...active.map(one => ({ id: one.id, name: one.name, note: one.username })),
    ...assigned
      .filter(one => !activeIds.has(one.id))
      .map(one => ({ id: one.id, name: one.name, note: 'Deactivated' })),
  ].sort((a, b) => a.name.localeCompare(b.name, 'en-GB'));
}
