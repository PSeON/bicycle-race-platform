import './TabLink.scss';
import type { ReactNode } from 'react';
import { NavLink, type To } from 'react-router';

type TabLinkProps = {
  readonly to: To;
  /** Open only at exactly this address, not at the addresses below it. */
  readonly isEnd?: boolean;
  readonly children: ReactNode;
};

/** One tab of `Tabs`. */
export function TabLink({ to, isEnd = false, children }: TabLinkProps) {
  return (
    <NavLink className="TabLink" to={to} end={isEnd}>
      {children}
    </NavLink>
  );
}
