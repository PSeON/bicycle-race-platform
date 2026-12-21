import { RouterContextProvider } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { findSafeNext, isSignedIn, loadUser } from '~/session';

test.each([
  ['/races/tour-2026', '/races/tour-2026'],
  ['/riders?filter=marsh', '/riders?filter=marsh'],
  ['//evil.example', '/'],
  ['/\\evil.example', '/'],
  ['https://evil.example', '/'],
  ['races', '/'],
])('after signing in, %s opens %s', (next, expected) => {
  expect(findSafeNext(next)).toBe(expected);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function loadAt(path: string, status: number, body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );
  const url = new URL(`http://test/admin${path}`);
  return loadUser({
    request: new Request(url),
    url,
    pattern: '',
    params: {},
    context: new RouterContextProvider(),
  });
}

test("the pages' loaders learn that nobody is signed in, and need not wait", async () => {
  const user = loadAt('/riders?q=a', 401, {
    code: 'not_signed_in',
    message: 'Sign in first.',
    fields: [],
  });
  expect(await isSignedIn()).toBe(false);
  const answer = await user;
  if (!(answer instanceof Response)) {
    throw new Error('Expected a redirect.');
  }
  expect(answer.headers.get('Location')).toBe('/sign-in?next=%2Friders%3Fq%3Da');
});

test("the pages' loaders go ahead once the user is known", async () => {
  const user = loadAt('/', 200, { name: 'Olivia Marsh', role: 'organiser' });
  expect(await isSignedIn()).toBe(true);
  expect(await user).toEqual({ name: 'Olivia Marsh', role: 'organiser' });
});

test('someone with a password from the administrator must choose their own first', async () => {
  const user = loadAt('/races', 200, { name: 'Anna Berg', mustChangePassword: true });
  expect(await isSignedIn()).toBe(false);
  const answer = await user;
  if (!(answer instanceof Response)) {
    throw new Error('Expected a redirect.');
  }
  expect(answer.headers.get('Location')).toBe('/password?next=%2Fraces');
});
