import './ResultStatusLabel.scss';
import type { ResultStatus } from '~shared/apiTypes';
import { classNames } from '~shared/classNames';

type ResultStatusLabelProps = { readonly status: ResultStatus };

/** Says how final a result is. The outline differs too, so colour is never the only sign. */
export function ResultStatusLabel({ status }: ResultStatusLabelProps) {
  return (
    <span
      className={classNames(
        'ResultStatusLabel',
        status === 'official' && 'm-official',
        status === 'official, corrected' && 'm-corrected',
      )}
    >
      {status}
    </span>
  );
}
