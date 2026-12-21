import './PublicationLabel.scss';
import { classNames } from '~shared/classNames';

const names = { draft: 'Draft', removed: 'Removed', deactivated: 'Deactivated' };

type PublicationLabelProps = {
  /**
   * A draft is not public yet. Removed means anonymous: only its results remain. Deactivated is
   * an account that can no longer sign in.
   */
  readonly state: 'draft' | 'removed' | 'deactivated';
};

/** Marks what is not in normal use. Published items and active accounts have no label. */
export function PublicationLabel({ state }: PublicationLabelProps) {
  return (
    <span className={classNames('PublicationLabel', state !== 'draft' && 'm-removed')}>
      {names[state]}
    </span>
  );
}
