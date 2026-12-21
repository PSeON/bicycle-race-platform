import './EntityBrowser.scss';
import { useState } from 'react';
import {
  useFetcher,
  useLocation,
  useNavigate,
  useOutlet,
  useParams,
  useSearchParams,
} from 'react-router';
import { classNames } from '~shared/classNames';
import { Button } from '~/atoms/Button';
import { Icon } from '~/atoms/Icon';
import { DeleteDialog } from '~/components/DeleteDialog';
import { EmptyState } from '~/components/EmptyState';
import { deletedText, isPlainSuccess, type DeletionReport } from '~/deletion';
import { EntityList } from '~/components/EntityList';
import type { EntityKind } from '~/entityKinds';
import { filterItems, readSortOrder, sortItems, type ListItem, type SortOrder } from '~/listView';

/** What the page of an item gets from the list around it. */
export type EntityOutletContext = {
  readonly kind: EntityKind;
  readonly items: readonly ListItem[];
};

type EntityBrowserProps = {
  readonly kind: EntityKind;
  readonly items: readonly ListItem[];
  /** Organisers can create and delete. Commissaires only open races. */
  readonly canChange: boolean;
  /** Accounts are deactivated in their form instead. */
  readonly canDelete?: boolean;
};

/** The list of one type of item beside the form of the open one. */
export function EntityBrowser({
  kind,
  items,
  canChange,
  canDelete = canChange,
}: EntityBrowserProps) {
  const [params, setParams] = useSearchParams();
  const openKey = useParams()[kind.param];
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const context: EntityOutletContext = { kind, items };
  const outlet = useOutlet(context);

  const location = useLocation();
  // The box shows what was typed at once. The address follows a moment later, so it is copied
  // only when something else changes it, such as going back or choosing the type in the tree.
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [seenLocation, setSeenLocation] = useState(location.key);
  if (location.key !== seenLocation) {
    setSeenLocation(location.key);
    if (!isFromFilter(location.state)) {
      setQuery(params.get('q') ?? '');
    }
  }
  const sort = readSortOrder(params.get('sort'), kind.sortOrders);
  const shown = sortItems(filterItems(items, query), sort);
  // The filter and order stay in the address of every item, so going back keeps them.
  const search = params.size > 0 ? `?${params.toString()}` : '';
  // Deleted items are no longer ticked.
  const tickedKeys = new Set(items.filter(item => ticked.has(item.key)).map(item => item.key));

  // Deleting: the dialog keeps the items it asked about, as the list loses them once deleted.
  const navigate = useNavigate();
  const deletion = useFetcher<DeletionReport>();
  const [asked, setAsked] = useState<readonly ListItem[] | null>(null);
  const [report, setReport] = useState<DeletionReport | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [seenReport, setSeenReport] = useState(deletion.data);
  if (deletion.data !== seenReport && deletion.state === 'idle') {
    setSeenReport(deletion.data);
    if (deletion.data !== undefined && asked !== null) {
      const done = deletion.data;
      const [first] = done.deleted;
      setTicked(new Set());
      setStatus(
        done.deleted.length === 0
          ? null
          : deletedText(done.deleted.length, kind, asked.find(item => item.key === first)?.title),
      );
      if (isPlainSuccess(done)) {
        setAsked(null);
      } else {
        setReport(done);
      }
    }
  }

  function confirmDeletion(withCompetitors: boolean) {
    if (asked === null) {
      return;
    }
    const keys = asked.map(item => item.key);
    // The open item is closed first, so its page does not try to load it again.
    if (openKey !== undefined && keys.includes(openKey)) {
      void navigate(`/${kind.path}${search}`);
    }
    void deletion.submit(
      { keys, withCompetitors },
      {
        method: 'DELETE',
        action: `/${kind.path}`,
        encType: 'application/json',
      },
    );
  }

  function changeSearch(name: 'q' | 'sort', value: string, fallback: string) {
    setParams(
      current => {
        const next = new URLSearchParams(current);
        if (value === fallback) {
          next.delete(name);
        } else {
          next.set(name, value);
        }
        return next;
      },
      { replace: true, state: fromFilter },
    );
  }

  const newTo = canChange ? `/${kind.path}/new${search}` : undefined;
  return (
    <div className={classNames('EntityBrowser', outlet !== null && 'm-open')}>
      <div className="EntityBrowser-list">
        <EntityList
          kind={kind}
          total={items.length}
          shown={shown}
          query={query}
          onQueryChange={value => {
            setQuery(value);
            changeSearch('q', value, '');
          }}
          sort={sort}
          onSortChange={(value: SortOrder) => {
            changeSearch('sort', value, kind.sortOrders[0] ?? '');
          }}
          openKey={openKey}
          linkTo={key => `/${kind.path}/${encodeURIComponent(key)}${search}`}
          {...(newTo !== undefined && { newTo })}
          {...(canDelete && {
            ticks: {
              keys: tickedKeys,
              onChange: keys => {
                setTicked(keys);
                setStatus(null);
              },
              onDelete: () => {
                setReport(null);
                setAsked(items.filter(item => tickedKeys.has(item.key)));
              },
              status,
            },
          })}
        />
        {asked !== null && (
          <DeleteDialog
            kind={kind}
            items={asked}
            canTakeCompetitors={kind.path === 'races'}
            isBusy={deletion.state !== 'idle'}
            report={report}
            onConfirm={confirmDeletion}
            onClose={() => {
              if (deletion.state === 'idle') {
                setAsked(null);
                setReport(null);
              }
            }}
          />
        )}
      </div>
      <div className="EntityBrowser-main">
        {outlet ?? (
          <EmptyState
            icon={kind.icon}
            title={`No ${kind.one} open`}
            action={
              newTo !== undefined && (
                <Button to={newTo}>
                  <Icon name="plus" />
                  New {kind.one}
                </Button>
              )
            }
          >
            {canChange
              ? `Choose one in the list to change it, or create a new ${kind.one}.`
              : `Choose one in the list to record its results.`}
          </EmptyState>
        )}
      </div>
    </div>
  );
}

const fromFilter = { isFromFilter: true };

function isFromFilter(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'isFromFilter' in state;
}
