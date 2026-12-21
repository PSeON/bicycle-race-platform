import './EntityTree.scss';
import { useState, type KeyboardEvent } from 'react';
import { NavLink } from 'react-router';
import type { Role } from '~shared/apiTypes';
import { classNames } from '~shared/classNames';
import { Icon, type IconName } from '~/atoms/Icon';
import { IconButton } from '~/atoms/IconButton';
import { races, riders, series, teams, users } from '~/entityKinds';
import { canManageRaces } from '~/permissions';

type TreeItem = {
  readonly path: string;
  readonly title: string;
  readonly icon: IconName;
};

type TreeGroup = { readonly name: string; readonly items: readonly TreeItem[] };

const changeLog: TreeItem = {
  path: 'changes',
  title: 'Change log',
  icon: 'log',
};

const groups: readonly TreeGroup[] = [
  { name: 'Racing', items: [races, series] },
  { name: 'People', items: [teams, riders] },
  { name: 'Access', items: [users] },
  { name: 'History', items: [changeLog] },
];

// Commissaires cannot change the rest, so they do not see it.
const commissaireItems = new Set([races.path, changeLog.path]);

type EntityTreeProps = { readonly role: Role };

/** The first sidebar: the types of items, in groups. Choosing one opens its list. */
export function EntityTree({ role }: EntityTreeProps) {
  const [isFolded, setIsFolded] = useState(false);
  const [closedGroups, setClosedGroups] = useState<ReadonlySet<string>>(new Set());
  const shownGroups = groups
    .map(group => ({
      ...group,
      items: group.items.filter(item => canManageRaces(role) || commissaireItems.has(item.path)),
    }))
    .filter(group => group.items.length > 0);

  // The arrow keys move between the types, as in a menu.
  function handleKey(event: KeyboardEvent<HTMLElement>) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step === undefined) {
      return;
    }
    const links = [...event.currentTarget.querySelectorAll('a')];
    const index = links.findIndex(link => link === document.activeElement);
    const next = links[index + step];
    if (index >= 0 && next !== undefined) {
      event.preventDefault();
      next.focus();
    }
  }

  return (
    <nav
      className={classNames('EntityTree', isFolded && 'm-rail')}
      aria-label="Types of items"
      onKeyDown={handleKey}
    >
      {shownGroups.map(group => {
        const isOpen = !closedGroups.has(group.name);
        return (
          <div className="EntityTree-group" key={group.name}>
            <button
              className="EntityTree-groupName"
              type="button"
              aria-expanded={isOpen}
              onClick={() => {
                const next = new Set(closedGroups);
                if (!next.delete(group.name)) {
                  next.add(group.name);
                }
                setClosedGroups(next);
              }}
            >
              <span className="EntityTree-chevron">
                <Icon name="chevronDown" />
              </span>
              {group.name}
            </button>
            {isOpen &&
              group.items.map(item => (
                <NavLink
                  key={item.path}
                  className="EntityTree-item"
                  to={`/${item.path}`}
                  // Folded to icons, the name is still read out and shown as a tooltip.
                  aria-label={item.title}
                  title={item.title}
                >
                  <span className="EntityTree-icon">
                    <Icon name={item.icon} />
                  </span>
                  <span className="EntityTree-name">{item.title}</span>
                </NavLink>
              ))}
          </div>
        );
      })}
      <div className="EntityTree-foot">
        <IconButton
          icon="panel"
          label={isFolded ? 'Show the names' : 'Fold to icons'}
          isActive={isFolded}
          onClick={() => {
            setIsFolded(!isFolded);
          }}
        />
      </div>
    </nav>
  );
}
