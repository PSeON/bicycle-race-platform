import "./index.scss";
import { Outlet, ScrollRestoration } from "react-router";
import type { Load } from "~/routes";
import { LiveUpdates } from "~/sections/LiveUpdates";
import { SiteFooter } from "~/sections/SiteFooter";
import { SiteHeader } from "~/sections/SiteHeader";

type PageLayoutProps = { readonly load: Load };

/** The frame around every page. */
export function PageLayout({ load }: PageLayoutProps) {
  return (
    <div className="PageLayout">
      <a className="PageLayout-skip" href="#content">
        Skip to content
      </a>
      <SiteHeader />
      <main id="content" className="PageLayout-content" tabIndex={-1}>
        <Outlet />
        <LiveUpdates load={load} />
      </main>
      <SiteFooter />
      <ScrollRestoration />
    </div>
  );
}
