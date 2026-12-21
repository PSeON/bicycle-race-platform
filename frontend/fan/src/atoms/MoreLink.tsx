import './MoreLink.scss';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

type MoreLinkProps = { readonly to: string; readonly children: ReactNode };

/** Leads from a preview to the complete page. */
export function MoreLink({ to, children }: MoreLinkProps) {
  return (
    <Link className="MoreLink" to={to}>
      {children} <span aria-hidden="true">›</span>
    </Link>
  );
}
