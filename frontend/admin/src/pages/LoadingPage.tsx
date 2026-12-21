import "./LoadingPage.scss";
import { VisuallyHidden } from "~/atoms/VisuallyHidden";

/** Shown while the first page loads: the app bar's place, so nothing jumps. */
export function LoadingPage() {
  return (
    <div className="LoadingPage" aria-busy="true">
      <VisuallyHidden>Loading</VisuallyHidden>
    </div>
  );
}
