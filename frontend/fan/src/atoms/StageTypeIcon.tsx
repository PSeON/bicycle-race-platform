import "./StageTypeIcon.scss";
import type { StageType } from "~shared/apiTypes";

type StageTypeIconProps = { readonly type: StageType };

const profiles: Record<StageType, string> = {
  flat: "M1 13 7 12l5 1 6-1.5 5 1",
  hilly: "M1 14 6 8l4 4 5-6 4 5 4-3",
  mountain: "M1 15 7 7l3 3.5L16 1l7 14",
  "individual time trial":
    "M12 9V5M12 1.5V0M18 9A6 6 0 1 1 6 9a6 6 0 0 1 12 0Z",
};

/** A small route profile. The name of the type always stands next to it. */
export function StageTypeIcon({ type }: StageTypeIconProps) {
  return (
    <svg className="StageTypeIcon" viewBox="0 -1 24 18" aria-hidden="true">
      <path d={profiles[type]} />
    </svg>
  );
}
