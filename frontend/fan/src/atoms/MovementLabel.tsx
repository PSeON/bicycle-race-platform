import './MovementLabel.scss';
import { classNames } from '~shared/classNames';
import { VisuallyHidden } from '~/atoms/VisuallyHidden';

type MovementLabelProps = {
  /** Places gained since the previous stage. Missing for a rider who was not ranked then. */
  readonly places: number | null;
};

export function MovementLabel({ places }: MovementLabelProps) {
  if (places === null) {
    return <span className="MovementLabel">New</span>;
  }
  if (places === 0) {
    return (
      <span className="MovementLabel">
        <span aria-hidden="true">=</span>
        <VisuallyHidden>No change</VisuallyHidden>
      </span>
    );
  }
  const isUp = places > 0;
  return (
    <span className={classNames('MovementLabel', isUp ? 'm-up' : 'm-down')}>
      <span aria-hidden="true">{isUp ? '▲' : '▼'} </span>
      <VisuallyHidden>{isUp ? 'Up ' : 'Down '}</VisuallyHidden>
      {Math.abs(places)}
    </span>
  );
}
