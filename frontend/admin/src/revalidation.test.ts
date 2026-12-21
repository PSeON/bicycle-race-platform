import { describe, expect, it } from 'vitest';
import { keepWhileSearching } from '~/revalidation';

function decide(current: string, next: string, formMethod?: 'POST') {
  return keepWhileSearching({
    currentUrl: new URL(current, 'http://test'),
    nextUrl: new URL(next, 'http://test'),
    currentParams: {},
    nextParams: {},
    defaultShouldRevalidate: true,
    ...(formMethod !== undefined && { formMethod }),
  });
}

describe('keepWhileSearching', () => {
  it('keeps the list while the filter or sort order changes', () => {
    expect(decide('/riders?q=a', '/riders?q=ab')).toBe(false);
    expect(decide('/riders', '/riders?sort=newest')).toBe(false);
  });

  it('follows the router otherwise', () => {
    expect(decide('/riders', '/teams')).toBe(true);
    expect(decide('/riders/1?q=a', '/riders/1?q=a')).toBe(true);
    expect(decide('/riders?q=a', '/riders?q=ab', 'POST')).toBe(true);
  });
});
