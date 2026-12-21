import "./EntityRows.scss";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import type { To } from "react-router";
import { ListRow } from "~/components/ListRow";
import {
  findRowRange,
  rowHeight,
  scrollToCentre,
  scrollToShow,
  type ListItem,
} from "~/listView";

type EntityRowsProps = {
  /** Already filtered and sorted. */
  readonly items: readonly ListItem[];
  /** What the list holds, for screen readers, such as "Riders". */
  readonly label: string;
  readonly openKey: string | undefined;
  readonly linkTo: (key: string) => To;
  /** Without this, rows have no checkboxes. */
  readonly ticks?: {
    readonly keys: ReadonlySet<string>;
    readonly onToggle: (key: string) => void;
  };
};

// Before the list is measured, enough rows for a tall window.
const guessedHeight = 1200;

/**
 * A virtual list: it is as tall as all its rows, but draws only those on screen, so tens of
 * thousands of riders scroll as smoothly as ten. Change its `key` when the filter or sort
 * order changes, so it starts again at the top.
 */
export function EntityRows({
  items,
  label,
  openKey,
  linkTo,
  ticks,
}: EntityRowsProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [viewportHeight, setViewportHeight] = useState(guessedHeight);
  const openIndex = items.findIndex((item) => item.key === openKey);
  // The open item is in view when the list first appears, such as after a reload.
  const [firstScrollTop] = useState(() =>
    openIndex < 0 ? 0 : scrollToCentre(openIndex, guessedHeight / 2),
  );
  const [scrollTop, setScrollTop] = useState(firstScrollTop);
  const [activeKey, setActiveKey] = useState(openKey);

  useEffect(() => {
    const element = viewport.current;
    if (element === null) {
      return;
    }
    element.scrollTop = firstScrollTop;
    const observer = new ResizeObserver(() => {
      setViewportHeight(element.clientHeight);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [firstScrollTop]);

  const foundActive = items.findIndex((item) => item.key === activeKey);
  const activeIndex = foundActive < 0 ? 0 : foundActive;
  const { start, end } = findRowRange(scrollTop, viewportHeight, items.length);
  const drawn = items.slice(start, end).map((item, offset) => ({
    item,
    index: start + offset,
  }));
  // The row with the focus stays drawn, or the focus would be lost while scrolling.
  const active = items[activeIndex];
  if (active !== undefined && (activeIndex < start || activeIndex >= end)) {
    drawn.push({ item: active, index: activeIndex });
  }

  function moveTo(index: number) {
    const element = viewport.current;
    const item = items[index];
    if (element === null || item === undefined) {
      return;
    }
    const top = scrollToShow(index, element.scrollTop, element.clientHeight);
    element.scrollTop = top;
    // The row must be drawn before it can take the focus.
    flushSync(() => {
      setScrollTop(top);
      setActiveKey(item.key);
    });
    element
      .querySelector<HTMLElement>(
        `[data-index="${String(index)}"] [data-row-link]`,
      )
      ?.focus();
  }

  function handleKey(event: KeyboardEvent) {
    const page = Math.max(1, Math.floor(viewportHeight / rowHeight) - 1);
    const moves: Record<string, number> = {
      ArrowDown: activeIndex + 1,
      ArrowUp: activeIndex - 1,
      PageDown: Math.min(items.length - 1, activeIndex + page),
      PageUp: Math.max(0, activeIndex - page),
      Home: 0,
      End: items.length - 1,
    };
    const target = moves[event.key];
    if (target !== undefined) {
      event.preventDefault();
      moveTo(target);
    } else if (
      event.key === " " &&
      ticks !== undefined &&
      active !== undefined &&
      // A checkbox that was clicked has the focus, and ticks itself.
      !(event.target instanceof HTMLInputElement)
    ) {
      event.preventDefault();
      ticks.onToggle(active.key);
    }
  }

  return (
    <div
      ref={viewport}
      className="EntityRows"
      onScroll={(event) => {
        setScrollTop(event.currentTarget.scrollTop);
      }}
    >
      <ul
        className="EntityRows-list"
        // Its height makes the scroll bar as long as the whole list.
        style={{ blockSize: items.length * rowHeight }}
        aria-label={label}
        onKeyDown={handleKey}
      >
        {drawn.map(({ item, index }) => (
          <ListRow
            key={item.key}
            item={item}
            index={index}
            count={items.length}
            to={linkTo(item.key)}
            isOpen={item.key === openKey}
            isActive={index === activeIndex}
            {...(ticks !== undefined && {
              tick: {
                isTicked: ticks.keys.has(item.key),
                onToggle: () => {
                  ticks.onToggle(item.key);
                },
              },
            })}
            onFocus={() => {
              setActiveKey(item.key);
            }}
          />
        ))}
      </ul>
    </div>
  );
}
