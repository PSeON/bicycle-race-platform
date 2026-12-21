import './StartNumber.scss';
import { classNames } from '~shared/classNames';
import { VisuallyHidden } from '~/atoms/VisuallyHidden';

type StartNumberProps = {
  readonly number: number;
  /** The rider's details were deleted. Only the number and results remain. */
  readonly isRemoved?: boolean;
};

/** The number a rider wears, drawn like the one pinned to a jersey. */
export function StartNumber({ number, isRemoved = false }: StartNumberProps) {
  return (
    <span className={classNames('StartNumber', isRemoved && 'm-removed')}>
      <VisuallyHidden>Number </VisuallyHidden>
      {number}
    </span>
  );
}
