import './PageBand.scss';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { paths } from '~/paths';

type PageBandProps = {
  readonly title: ReactNode;
  /** Shown above the title as the way back. Left out on the page of the race itself. */
  readonly race?: { readonly slug: string; readonly name: string };
  readonly children?: ReactNode;
};

/** The dark band with the title of a page, edged like the middle of a road. */
export function PageBand({ title, race, children }: PageBandProps) {
  return (
    <header className="PageBand">
      <div className="PageBand-content">
        {race && (
          <Link className="PageBand-race" to={paths.race(race.slug)}>
            ‹ {race.name}
          </Link>
        )}
        <h1>{title}</h1>
        {children}
      </div>
    </header>
  );
}
