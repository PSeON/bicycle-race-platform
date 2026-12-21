import "./FormGridWide.scss";
import type { ReactNode } from "react";

type FormGridWideProps = { readonly children: ReactNode };

/** A field of a `FormGrid` that takes the whole row. */
export function FormGridWide({ children }: FormGridWideProps) {
  return <div className="FormGridWide">{children}</div>;
}
