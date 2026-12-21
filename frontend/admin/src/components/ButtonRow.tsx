import './ButtonRow.scss';
import type { ReactNode } from 'react';

type ButtonRowProps = { readonly children: ReactNode };

/** Buttons side by side, which wrap when there is no room. */
export function ButtonRow({ children }: ButtonRowProps) {
  return <div className="ButtonRow">{children}</div>;
}
