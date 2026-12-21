import "./Kbd.scss";

type KbdProps = { readonly children: string };

/** A key to press, such as "Enter". */
export function Kbd({ children }: KbdProps) {
  return <kbd className="Kbd">{children}</kbd>;
}
