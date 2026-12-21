import './FormGrid.scss';
import type { ReactNode } from 'react';

type FormGridProps = { readonly children: ReactNode };

/** Fields side by side in columns of at least 200 px. A `FormGridWide` takes a whole row. */
export function FormGrid({ children }: FormGridProps) {
  return <div className="FormGrid">{children}</div>;
}
