import "./UpdateNotice.scss";
import { formatMoment } from "~shared/formatting/dates";

type UpdateNoticeProps = { readonly lastUpdate: string };

/** Says that live updates stopped, and how old the page is (UI-7). */
export function UpdateNotice({ lastUpdate }: UpdateNoticeProps) {
  return (
    <p className="UpdateNotice" role="status">
      Updates stopped. This page shows results from{" "}
      <time dateTime={lastUpdate}>{formatMoment(lastUpdate)}</time> and is
      trying to reconnect.
    </p>
  );
}
