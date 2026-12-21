import './sign-in.scss';
import { Outlet } from 'react-router';
import { NewReleaseDialog } from '~/components/NewReleaseDialog';

/** A single card on the page, with the app's name above it. */
export function SignInLayout() {
  return (
    <main className="SignInLayout">
      <div className="SignInLayout-card">
        <p className="SignInLayout-brand">
          Bicycle Race Platform
          <span className="SignInLayout-section">Administration</span>
        </p>
        <Outlet />
      </div>
      <NewReleaseDialog />
    </main>
  );
}
