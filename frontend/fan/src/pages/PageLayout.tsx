import "./PageLayout.scss";
import { Outlet, ScrollRestoration } from "react-router";
import { SiteFooter } from "~/sections/SiteFooter";
import { SiteHeader } from "~/sections/SiteHeader";

/** The frame around every page. */
export function PageLayout() {
  return (
    <div className="PageLayout">
      <a className="PageLayout-skip" href="#content">
        Skip to content
      </a>
      <SiteHeader />
      <main id="content" className="PageLayout-content" tabIndex={-1}>
        <Outlet />
      </main>
      <SiteFooter />
      <ScrollRestoration />
    </div>
  );
}
