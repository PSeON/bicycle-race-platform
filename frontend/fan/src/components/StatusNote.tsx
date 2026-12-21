import './StatusNote.scss';
import type { ResultStatus } from '~shared/apiTypes';
import { formatMoment } from '~shared/formatting/dates';
import { ResultStatusLabel } from '~/atoms/ResultStatusLabel';

type StatusNoteProps = {
  readonly status: ResultStatus;
  readonly changedAt?: string | null;
};

/** The status of a result, and for a corrected one when it last changed. */
export function StatusNote({ status, changedAt }: StatusNoteProps) {
  return (
    <span className="StatusNote">
      {status === 'official, corrected' && changedAt != null && (
        <span className="StatusNote-change">
          Changed <time dateTime={changedAt}>{formatMoment(changedAt)}</time>
        </span>
      )}
      <ResultStatusLabel status={status} />
    </span>
  );
}
