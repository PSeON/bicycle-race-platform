import "./SiteHeader.scss";
import { Link } from "react-router";
import { paths } from "~/paths";

/** The name of the site and its main links. */
export function SiteHeader() {
  return (
    <header className="SiteHeader">
      <nav className="SiteHeader-bar" aria-label="Main">
        <Link className="SiteHeader-brand" to={paths.races()}>
          Bicycle Race Platform
        </Link>
        <Link className="SiteHeader-link" to={paths.races()}>
          Races
        </Link>
        {/* Another application, so this is a normal link. */}
        <a className="SiteHeader-link" href="/admin/">
          Sign in
        </a>
      </nav>
    </header>
  );
}
