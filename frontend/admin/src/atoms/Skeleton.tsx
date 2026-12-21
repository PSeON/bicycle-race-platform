import "./Skeleton.scss";

/** Keeps the place of text that is still loading, so nothing jumps when it arrives. */
export function Skeleton() {
  return <span className="Skeleton" aria-hidden="true" />;
}
