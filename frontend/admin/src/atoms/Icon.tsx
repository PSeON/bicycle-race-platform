import './Icon.scss';
import { classNames } from '~shared/classNames';

const shapes = {
  flag: ['M3.5 14V2.5', 'M3.5 3h8.5l-1.75 2.75L12 8.5H3.5'],
  series: [
    'M13 6A5.5 5.5 0 0 0 3.1 5.2',
    'M3 2.5v3h3',
    'M3 10a5.5 5.5 0 0 0 9.9.8',
    'M13 13.5v-3h-3',
  ],
  team: ['M8 1.75 13.25 3.5v4.1c0 3.1-2.2 5.4-5.25 6.65C4.95 13 2.75 10.7 2.75 7.6V3.5Z'],
  rider: [
    'M10.75 5a2.75 2.75 0 1 1-5.5 0 2.75 2.75 0 0 1 5.5 0',
    'M2.75 14.25c.6-2.9 2.6-4.5 5.25-4.5s4.65 1.6 5.25 4.5',
  ],
  users: [
    'M8.5 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
    'M1.25 13.75c.5-2.6 2.3-4 4.75-4s4.25 1.4 4.75 4',
    'M10.5 2.6a2.5 2.5 0 0 1 0 4.8M12.25 10.1c1.3.6 2.2 1.8 2.5 3.65',
  ],
  log: ['M14.25 8A6.25 6.25 0 1 1 1.75 8a6.25 6.25 0 0 1 12.5 0', 'M8 4.5V8l2.5 1.5'],
  plus: ['M8 3v10M3 8h10'],
  search: ['M11.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0', 'm10.5 10.5 3.5 3.5'],
  chevronRight: ['m6 3.5 4.5 4.5L6 12.5'],
  chevronDown: ['m3.5 6 4.5 4.5L12.5 6'],
  trash: ['M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.75 6.5V11M9.25 6.5V11'],
  external: ['M9 2.5h4.5V7M13.5 2.5l-6 6M11.5 9.5v4h-9v-9h4'],
  sort: ['M5 13V3M2.5 5.5 5 3l2.5 2.5M11 3v10M8.5 10.5 11 13l2.5-2.5'],
  close: ['m4 4 8 8M12 4l-8 8'],
  check: ['m3.5 8.5 3 3 6-7'],
  panel: [
    'M3.5 2.5h9A1.5 1.5 0 0 1 14 4v8a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12V4a1.5 1.5 0 0 1 1.5-1.5Z',
    'M6 2.5v11',
  ],
  warning: ['M8 2.25 14.25 13.5H1.75Z', 'M8 6.5v3M8 11.6v.01'],
  info: ['M14.25 8A6.25 6.25 0 1 1 1.75 8a6.25 6.25 0 0 1 12.5 0', 'M8 7.25V11M8 5v.01'],
  signOut: ['M6 13.5H3V2.5h3M10.5 11 13.5 8l-3-3M13.5 8H6.5'],
  play: ['M4.5 2.75v10.5L13 8Z'],
  eye: [
    'M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z',
    'M10 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  ],
} as const;

export type IconName = keyof typeof shapes;

type IconProps = {
  readonly name: IconName;
  /** 40 px, for an empty state. */
  readonly isLarge?: boolean;
};

/**
 * A line icon of 16 px in the colour of the text. It is only decoration: the button or link
 * around it has the words.
 */
export function Icon({ name, isLarge = false }: IconProps) {
  return (
    <svg
      className={classNames('Icon', isLarge && 'm-large')}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      {shapes[name].map(shape => (
        <path key={shape} d={shape} />
      ))}
    </svg>
  );
}
