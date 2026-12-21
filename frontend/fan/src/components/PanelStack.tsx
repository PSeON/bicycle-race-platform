import './PanelStack.scss';
import type { ReactNode } from 'react';

type PanelStackProps = { readonly children: ReactNode };

/** Several panels below each other in one column of a section. */
export function PanelStack({ children }: PanelStackProps) {
  return <div className="PanelStack">{children}</div>;
}
