import "./SearchField.scss";
import type { ComponentProps } from "react";
import { Icon } from "~/atoms/Icon";
import { TextField } from "~/atoms/TextField";

type SearchFieldProps = Omit<
  ComponentProps<typeof TextField>,
  "look" | "type" | "isInvalid"
> & {
  /** Says what it searches. Also the placeholder, as there is no visible label. */
  readonly label: string;
};

/** A box to filter a list, with the search icon inside. */
export function SearchField({ label, ...props }: SearchFieldProps) {
  return (
    <label className="SearchField">
      <span className="SearchField-icon">
        <Icon name="search" />
      </span>
      <TextField
        {...props}
        look="search"
        type="search"
        placeholder={label}
        aria-label={label}
      />
    </label>
  );
}
