import "./Count.scss";

type CountProps = { readonly value: number };

const format = new Intl.NumberFormat("en-GB");

/** How many items there are, such as the riders in a list. */
export function Count({ value }: CountProps) {
  return <span className="Count">{format.format(value)}</span>;
}
