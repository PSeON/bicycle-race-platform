import { UpdateNotice } from "~/components/UpdateNotice";
import { RacePage } from "~/pages/RacePage";

export function StoppedUpdatesPage() {
  return (
    <>
      <RacePage />
      <UpdateNotice lastUpdate="2026-12-19T15:40:00Z" />
    </>
  );
}
