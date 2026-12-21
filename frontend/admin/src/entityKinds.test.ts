import { describe, expect, it } from 'vitest';
import { formatShortDays } from '~shared/formatting/dates';
import {
  ageOn,
  toRaceItem,
  toRiderItem,
  toSeriesItem,
  toTeamItem,
  toUserItem,
} from '~/entityKinds';

describe('ageOn', () => {
  it('counts a year only once the birthday has come', () => {
    expect(ageOn('2000-04-03', '2026-04-02')).toBe(25);
    expect(ageOn('2000-04-03', '2026-04-03')).toBe(26);
    expect(ageOn('2000-12-31', '2026-12-21')).toBe(25);
  });
});

describe('list rows', () => {
  it('describe a rider by country, age and team', () => {
    const rider = {
      id: 81,
      slug: 'daan-hoekzema',
      name: 'Daan Hoekzema',
      nationality: 'NED',
      dateOfBirth: '2000-04-03',
      teamName: 'Polderwind',
      isInPublishedRace: true,
      canChange: true,
    };
    expect(toRiderItem(rider, '2026-12-21')).toMatchObject({
      key: '81',
      title: 'Daan Hoekzema',
      meta: 'NED · 26 · Polderwind',
    });
    expect(toRiderItem({ ...rider, teamName: null }, '2026-12-21').meta).toBe('NED · 26');
  });

  it('describe a team by code, country and riders', () => {
    const team = {
      id: 3,
      slug: 'polderwind',
      name: 'Polderwind',
      code: 'PDW',
      country: 'NED',
      riderCount: 1,
      isInPublishedRace: false,
      canChange: true,
    };
    expect(toTeamItem(team).meta).toBe('PDW · NED · 1 rider');
    expect(toTeamItem({ ...team, riderCount: 0 }).meta).toBe('PDW · NED · No riders');
  });

  it('offer no deletion of what another organiser uses too', () => {
    const series = { id: 1, name: 'Harbour Classic', raceCount: 2 };
    expect(toSeriesItem({ ...series, canChange: true }).deletion).not.toBeNull();
    expect(toSeriesItem({ ...series, canChange: false }).deletion).toBeNull();
  });

  it('describe a user by role and username, and mark a deactivated one', () => {
    const user = {
      id: 5,
      username: 'anna',
      name: 'Anna Berg',
      role: 'commissaire' as const,
      isActive: true,
      mustChangePassword: true,
    };
    expect(toUserItem(user)).toMatchObject({
      meta: 'Commissaire · anna · has not signed in yet',
      badge: null,
    });
    expect(toUserItem({ ...user, isActive: false })).toMatchObject({
      meta: 'Commissaire · anna',
      badge: { kind: 'deactivated' },
    });
  });

  it('count the races of a series', () => {
    expect(
      toSeriesItem({ id: 1, name: 'Harbour Classic', raceCount: 2, canChange: true }).meta,
    ).toBe('2 races');
  });

  it('mark a draft race, and show the progress of a published one', () => {
    const race = {
      slug: 'tour-2027',
      name: 'Tour 2027',
      format: 'stage race' as const,
      startDate: '2027-07-14',
      endDate: '2027-07-22',
      isPublished: false,
      progress: 'upcoming' as const,
      owner: { id: 1, name: 'Olivia Marsh' },
    };
    expect(toRaceItem(race)).toMatchObject({
      key: 'tour-2027',
      meta: `Stage race · ${formatShortDays('2027-07-14', '2027-07-22')}`,
      badge: { kind: 'draft' },
    });
    expect(toRaceItem(race, true).meta).toContain('Olivia Marsh');
    expect(toRaceItem({ ...race, isPublished: true }).badge).toEqual({
      kind: 'progress',
      progress: 'upcoming',
    });
  });
});
