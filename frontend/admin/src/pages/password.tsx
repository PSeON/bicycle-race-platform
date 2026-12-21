import { Form, Link, useLoaderData, useSearchParams } from 'react-router';
import type { UserOutput } from '~shared/apiTypes';
import { Button } from '~/atoms/Button';
import { PasswordForm } from '~/components/PasswordForm';
import { findSafeNext } from '~/session';

/** Changes one's own password. After the first sign-in, nothing else works until this is done. */
export function PasswordPage() {
  const user = useLoaderData<UserOutput>();
  const [searchParams] = useSearchParams();
  const next = findSafeNext(searchParams.get('next') ?? '/');
  return (
    <>
      <title>Change password · Administration</title>
      <h1>{user.mustChangePassword ? 'Choose your own password' : 'Change password'}</h1>
      <p>
        {user.mustChangePassword
          ? `Welcome, ${user.name}. Someone else knows your current password, so choose one that only you know.`
          : 'You stay signed in here, and are signed out everywhere else.'}
      </p>
      <PasswordForm next={next} />
      {user.mustChangePassword ? (
        <Form method="post" action="/sign-out">
          <Button type="submit" look="quiet">
            Sign out
          </Button>
        </Form>
      ) : (
        <Link to={next}>Back without changing it</Link>
      )}
    </>
  );
}
