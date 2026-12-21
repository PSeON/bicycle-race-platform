import './FormArea.scss';
import type { ReactNode } from 'react';

type FormAreaProps = { readonly children: ReactNode };

/** The part of the workspace that scrolls, with the open item's form, at most 960 px wide. */
export function FormArea({ children }: FormAreaProps) {
  return (
    <div className="FormArea">
      <div className="FormArea-content">{children}</div>
    </div>
  );
}
