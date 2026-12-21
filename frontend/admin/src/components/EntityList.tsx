import './EntityList.scss';
import { useEffect, useRef } from 'react';
import type { To } from 'react-router';
import { classNames } from '~shared/classNames';
import { Button } from '~/atoms/Button';
import { Checkbox } from '~/atoms/Checkbox';
import { Count } from '~/atoms/Count';
import { Icon } from '~/atoms/Icon';
import { SearchField } from '~/atoms/SearchField';
import { Select } from '~/atoms/Select';
import { EntityRows } from '~/components/EntityRows';
import type { EntityKind } from '~/entityKinds';
import { sortNames, type ListItem, type SortOrder } from '~/listView';

type EntityListProps = {
  readonly kind: EntityKind;
  /** How many items there are, matching the filter or not. */
  readonly total: number;
  /** The items that match the filter, sorted. */
  readonly shown: readonly ListItem[];
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly sort: SortOrder;
  readonly onSortChange: (sort: SortOrder) => void;
  readonly openKey: string | undefined;
  readonly linkTo: (key: string) => To;
  /** The address of an empty form. Without it, there is no New button. */
  readonly newTo?: To;
  /** Without this, the list has no checkboxes. */
  readonly ticks?: {
    readonly keys: ReadonlySet<string>;
    readonly onChange: (keys: ReadonlySet<string>) => void;
    /** Asks before deleting the ticked items. */
    readonly onDelete: () => void;
    /** What the last deletion did, until something is ticked again. */
    readonly status: string | null;
  };
};

/** The second sidebar: every item of one type, with a filter, sort order, New and checkboxes. */
export function EntityList({
  kind,
  total,
  shown,
  query,
  onQueryChange,
  sort,
  onSortChange,
  openKey,
  linkTo,
  newTo,
  ticks,
}: EntityListProps) {
  const filter = useRef<HTMLInputElement>(null);

  // "/" jumps to the filter from anywhere, unless the user is typing.
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const target = event.target;
      const isTyping =
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName));
      if (event.key === '/' && !isTyping && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        filter.current?.focus();
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const deletable = shown.filter(item => item.deletion !== null);
  const tickedShown =
    ticks === undefined ? 0 : deletable.filter(item => ticks.keys.has(item.key)).length;
  const lowerTitle = kind.title.toLowerCase();

  return (
    <section className="EntityList" aria-label={kind.title}>
      <div className="EntityList-header">
        <h2 className="EntityList-title">{kind.title}</h2>
        <Count value={total} />
        {newTo !== undefined && (
          <Button to={newTo} isSmall>
            <Icon name="plus" />
            New
          </Button>
        )}
      </div>
      <div className="EntityList-tools">
        <div className="EntityList-search">
          <SearchField
            ref={filter}
            label={`Filter ${lowerTitle}`}
            value={query}
            onChange={event => {
              onQueryChange(event.target.value);
            }}
            onKeyDown={event => {
              if (event.key === 'Escape' && query !== '') {
                event.preventDefault();
                onQueryChange('');
              }
            }}
          />
        </div>
        <div className="EntityList-sort">
          <Select
            aria-label="Sort"
            value={sort}
            onChange={event => {
              const order = kind.sortOrders.find(option => option === event.target.value);
              if (order !== undefined) {
                onSortChange(order);
              }
            }}
          >
            {kind.sortOrders.map(order => (
              <option key={order} value={order}>
                {sortNames[order]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {ticks !== undefined && (
        <div className={classNames('EntityList-bar', ticks.keys.size > 0 && 'm-selecting')}>
          <label className="EntityList-selectAll">
            <Checkbox
              checked={deletable.length > 0 && tickedShown === deletable.length}
              isMixed={tickedShown > 0 && tickedShown < deletable.length}
              disabled={deletable.length === 0}
              onChange={() => {
                const next = new Set(ticks.keys);
                const tickAll = tickedShown < deletable.length;
                // Only the rows that match the filter, never hidden ones.
                for (const item of deletable) {
                  if (tickAll) {
                    next.add(item.key);
                  } else {
                    next.delete(item.key);
                  }
                }
                ticks.onChange(next);
              }}
            />
            <span aria-live="polite">
              {ticks.keys.size === 0 && ticks.status !== null
                ? ticks.status
                : selectionText(ticks.keys.size, total, shown.length, deletable.length, query)}
            </span>
          </label>
          {ticks.keys.size > 0 && (
            <Button look="danger" isSmall onClick={ticks.onDelete}>
              <Icon name="trash" />
              Delete…
            </Button>
          )}
        </div>
      )}
      {shown.length > 0 ? (
        <EntityRows
          // Starts again at the top for another filter or order.
          key={`${query}|${sort}`}
          items={shown}
          label={kind.title}
          openKey={openKey}
          linkTo={linkTo}
          {...(ticks !== undefined && {
            ticks: {
              keys: ticks.keys,
              onToggle: key => {
                const next = new Set(ticks.keys);
                if (!next.delete(key)) {
                  next.add(key);
                }
                ticks.onChange(next);
              },
            },
          })}
        />
      ) : (
        <div className="EntityList-empty">
          {total === 0 ? (
            <>
              <p className="EntityList-emptyTitle">No {lowerTitle} yet.</p>
              {newTo !== undefined ? (
                <p>Create the first {kind.one} with New.</p>
              ) : (
                <p>A race appears here once its organiser has published it and chosen you.</p>
              )}
            </>
          ) : (
            <>
              <p className="EntityList-emptyTitle">
                No {lowerTitle} match “{query}”.
              </p>
              <p>Check the spelling, or search by another word.</p>
              <Button
                isSmall
                onClick={() => {
                  onQueryChange('');
                  filter.current?.focus();
                }}
              >
                Clear the filter
              </Button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function selectionText(
  ticked: number,
  total: number,
  shown: number,
  deletable: number,
  query: string,
): string {
  if (ticked > 0) {
    return `${format.format(ticked)} of ${format.format(total)} selected`;
  }
  if (shown === 0) {
    return 'No matches';
  }
  if (deletable === 0) {
    return 'None that you can delete';
  }
  return query === ''
    ? `Select all ${format.format(deletable)}`
    : `Select all ${format.format(deletable)} shown`;
}

const format = new Intl.NumberFormat('en-GB');
