import "./LoadingPage.scss";
import { VisuallyHidden } from "~/atoms/VisuallyHidden";
import { SectionColumns } from "~/components/SectionColumns";

/** Has the shape of a page, so little moves when the content arrives (PRF-4). */
export function LoadingPage() {
  return (
    <div className="LoadingPage">
      <p role="status">
        <VisuallyHidden>Loading</VisuallyHidden>
      </p>
      <div className="LoadingPage-band" />
      <SectionColumns isSplit>
        <div className="LoadingPage-panel" />
        <div className="LoadingPage-panel" />
      </SectionColumns>
    </div>
  );
}
