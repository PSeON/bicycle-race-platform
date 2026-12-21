import "./Tabs.scss";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { classNames } from "~shared/classNames";

type TabsProps = {
  /** What the tabs choose between, for screen readers. */
  readonly label: string;
  /** `TabLink`s, each with its own address. */
  readonly children: ReactNode;
};

/**
 * Parts of one item side by side, with a line under the open one. Tabs that do not fit scroll
 * sideways, with a fade at the edge that hides more, and the open one is scrolled into view.
 */
export function Tabs({ label, children }: TabsProps) {
  const ref = useRef<HTMLElement>(null);
  const [hidden, setHidden] = useState({ before: false, after: false });

  useEffect(() => {
    const nav = ref.current;
    if (nav === null) {
      return;
    }
    function measure(element: HTMLElement) {
      const before = element.scrollLeft > 0;
      const after =
        element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
      setHidden((current) =>
        current.before === before && current.after === after
          ? current
          : { before, after },
      );
    }
    const open = nav.querySelector<HTMLElement>("[aria-current='page']");
    if (open !== null) {
      const end = open.offsetLeft + open.offsetWidth - nav.clientWidth;
      if (end > nav.scrollLeft) {
        nav.scrollLeft = end + 32;
      } else if (open.offsetLeft < nav.scrollLeft) {
        nav.scrollLeft = open.offsetLeft - 32;
      }
    }
    measure(nav);
    const handleScroll = () => {
      measure(nav);
    };
    const observer = new ResizeObserver(handleScroll);
    observer.observe(nav);
    nav.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      observer.disconnect();
      nav.removeEventListener("scroll", handleScroll);
    };
  });

  return (
    <nav
      ref={ref}
      className={classNames(
        "Tabs",
        hidden.before && "m-moreBefore",
        hidden.after && "m-moreAfter",
      )}
      aria-label={label}
    >
      {children}
    </nav>
  );
}
