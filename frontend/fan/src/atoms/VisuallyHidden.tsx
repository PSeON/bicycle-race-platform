import "./VisuallyHidden.scss";
import type { ReactNode } from "react";

type VisuallyHiddenProps = { readonly children: ReactNode };

/** Text only for screen readers, for what others see from a symbol. */
export function VisuallyHidden({ children }: VisuallyHiddenProps) {
  return <span className="VisuallyHidden">{children}</span>;
}
