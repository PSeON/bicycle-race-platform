import { useSearchParams } from 'react-router';
import { SignInForm } from '~/components/SignInForm';
import { findSafeNext } from '~/session';

/** Asks for the username and password, then opens the page the user asked for. */
export function SignInPage() {
  const [searchParams] = useSearchParams();
  return (
    <>
      <title>Sign in · Administration</title>
      <h1>Sign in</h1>
      <SignInForm next={findSafeNext(searchParams.get('next') ?? '/')} />
    </>
  );
}
