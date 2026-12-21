import "./Select.scss";
import type { ComponentProps } from "react";

type SelectProps = Omit<ComponentProps<"select">, "className">;

/** A choice from a short list, with the look of a text field. */
export function Select(props: SelectProps) {
  return <select {...props} className="Select" />;
}
