import "./Checkbox.scss";
import type { ComponentProps } from "react";

type CheckboxProps = Omit<ComponentProps<"input">, "className" | "type"> & {
  /** Neither ticked nor empty, for "some of the items below". */
  readonly isMixed?: boolean;
};

/** A box to tick, such as one to choose items for deleting. */
export function Checkbox({ isMixed = false, ...props }: CheckboxProps) {
  return (
    <input
      {...props}
      ref={(input) => {
        // Only a property sets this state. There is no attribute for it.
        if (input !== null) {
          input.indeterminate = isMixed;
        }
      }}
      className="Checkbox"
      type="checkbox"
    />
  );
}
