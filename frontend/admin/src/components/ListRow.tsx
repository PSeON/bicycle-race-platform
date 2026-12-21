import './ListRow.scss';
import type { CSSProperties } from 'react';
import { Link, type To } from 'react-router';
import { classNames } from '~shared/classNames';
import { Checkbox } from '~/atoms/Checkbox';
import { ProgressLabel } from '~/atoms/ProgressLabel';
import { PublicationLabel } from '~/atoms/PublicationLabel';
import { rowHeight, type ListItem } from '~/listView';

type ListRowProps = {
  readonly item: ListItem;
  /** Its place in the whole list, counted from 0. */
  readonly index: number;
  readonly count: number;
  readonly to: To;
  /** The item open in the form. */
  readonly isOpen: boolean;
  /** The row that Tab reaches. The arrow keys move this. */
  readonly isActive: boolean;
  /** Without this, the row has no checkbox, as for commissaires. */
  readonly tick?: {
    readonly isTicked: boolean;
    readonly onToggle: () => void;
  };
  readonly onFocus: () => void;
};

/** One item in a list: a checkbox, two lines and a label. Always exactly 56 px high. */
export function ListRow({ item, index, count, to, isOpen, isActive, tick, onFocus }: ListRowProps) {
  // The place of a row in a virtual list is known only while scrolling, so it cannot be a class.
  const place: CSSProperties = { insetBlockStart: index * rowHeight };
  return (
    <li
      className={classNames('ListRow', isOpen && 'm-open')}
      style={place}
      aria-setsize={count}
      aria-posinset={index + 1}
      data-index={index}
    >
      {tick !== undefined && (
        <label className="ListRow-tick">
          <Checkbox
            checked={tick.isTicked}
            onChange={tick.onToggle}
            // The form of the item says why.
            disabled={item.deletion === null}
            // The row's Space key ticks it, so the boxes need no stops of their own for Tab.
            tabIndex={-1}
            aria-label={`Select ${item.title}`}
          />
        </label>
      )}
      <Link
        className="ListRow-link"
        to={to}
        tabIndex={isActive ? 0 : -1}
        aria-current={isOpen ? 'page' : undefined}
        title={item.title}
        data-row-link
        onFocus={onFocus}
      >
        <span className="ListRow-main">
          <span className="ListRow-title">{item.title}</span>
          <span className="ListRow-meta">{item.meta}</span>
        </span>
        {item.badge !== null && (
          <span className="ListRow-end">
            {item.badge.kind === 'progress' ? (
              <ProgressLabel progress={item.badge.progress} />
            ) : (
              <PublicationLabel state={item.badge.kind} />
            )}
          </span>
        )}
      </Link>
    </li>
  );
}
