import "./JerseyIcon.scss";
import type { ClassificationKind } from "~shared/apiTypes";
import { classNames } from "~shared/classNames";

type JerseyIconProps = { readonly kind: ClassificationKind };

const dots = [
  [5.6, 7.6],
  [10, 8.5],
  [14, 8.5],
  [18.4, 7.6],
  [12, 11.8],
  [9.4, 15],
  [14.6, 15],
  [12, 18.2],
] as const;

/** The leader's jersey of a classification. The name always stands next to it. */
export function JerseyIcon({ kind }: JerseyIconProps) {
  return (
    <svg
      className={classNames(
        "JerseyIcon",
        kind === "general" && "m-general",
        kind === "points" && "m-points",
      )}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        className="JerseyIcon-cloth"
        d="M8 3 2.5 6.2 5 11.2 7 10.2V21h10V10.2l2 1 2.5-5L16 3c-1.2 2-6.8 2-8 0Z"
      />
      {kind === "mountains" &&
        dots.map(([x, y]) => (
          <circle
            key={`${String(x)} ${String(y)}`}
            className="JerseyIcon-dot"
            cx={x}
            cy={y}
            r={1.2}
          />
        ))}
    </svg>
  );
}
