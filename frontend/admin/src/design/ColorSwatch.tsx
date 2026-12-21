import './ColorSwatch.scss';
type ColorSwatchProps = { readonly name: string };

export function ColorSwatch({ name }: ColorSwatchProps) {
  return (
    <li className="ColorSwatch">
      <svg className="ColorSwatch-color" aria-hidden="true">
        <rect width="100%" height="100%" fill={`var(--color-${name})`} />
      </svg>
      {name}
    </li>
  );
}
