import type { Role } from '~shared/apiTypes';
import type { EntityKind } from '~/entityKinds';

// What the app shows each role. The API checks every request itself (SEC-1).

/** Setting up and running races, and adding commissaires. */
export function canManageRaces(role: Role): boolean {
  return role === 'organiser' || role === 'admin';
}

/** Organisers cannot, because the people who run a race should not decide its results. */
export function canRecordResults(role: Role): boolean {
  return role === 'commissaire' || role === 'admin';
}

/** Why a team, rider or series cannot be changed, or null if it can. */
export function whyLocked(
  kind: EntityKind,
  record: { readonly canChange: boolean } | undefined,
): string | null {
  return record === undefined || record.canChange
    ? null
    : `This ${kind.one} is also in a race of another organiser, so only the administrator can change it.`;
}
