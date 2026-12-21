import './AppBar.scss';
import { Link, useFetcher, useLocation } from 'react-router';
import type { UserOutput } from '~shared/apiTypes';
import { Icon } from '~/atoms/Icon';
import { roleNames } from '~/labels';

type AppBarProps = { readonly user: UserOutput };

/** The dark bar at the top: the app's name, a link to the fan site and who is signed in. */
export function AppBar({ user }: AppBarProps) {
  const fetcher = useFetcher();
  const { pathname, search } = useLocation();
  const next = new URLSearchParams({ next: pathname + search }).toString();
  return (
    <header className="AppBar">
      <Link className="AppBar-brand" to="/">
        <svg className="AppBar-mark" viewBox="0 0 24 24" aria-hidden="true">
          <path
            className="AppBar-markShape"
            d="M8 3 2.5 6.2 5 11.2 7 10.2V21h10V10.2l2 1 2.5-5L16 3c-1.2 2-6.8 2-8 0Z"
          />
        </svg>
        Bicycle Race Platform
        <span className="AppBar-section">Administration</span>
      </Link>
      <span className="AppBar-spacer" />
      <a className="AppBar-link" href="/" target="_blank" rel="noreferrer">
        Fan site
        <Icon name="external" />
      </a>
      <div className="AppBar-user">
        <span className="AppBar-name">{user.name}</span>
        <span className="AppBar-role">{roleNames[user.role]}</span>
        <Link className="AppBar-link" to={`/password?${next}`}>
          Change password
        </Link>
        <fetcher.Form method="post" action="/sign-out">
          <button className="AppBar-signOut" type="submit" disabled={fetcher.state !== 'idle'}>
            <Icon name="signOut" />
            Sign out
          </button>
        </fetcher.Form>
      </div>
    </header>
  );
}
