import './changes.scss';
import { useLoaderData } from 'react-router';
import type { ChangesOutput, Role } from '~shared/apiTypes';
import { FormArea } from '~/components/FormArea';
import { ChangeLog } from '~/sections/ChangeLog';
import { useUser } from '~/session';

const descriptions: Record<Role, string> = {
  admin: 'Every change, newest first, including those of deleted races. Fans never see it.',
  organiser:
    'Every change to your races, and your own changes to everything else, newest first. Fans never see it.',
  commissaire: 'Every change to the races you record, newest first. Fans never see it.',
};

/** Who changed what, in every race of the user and in what the races share. */
export function ChangesPage() {
  const first = useLoaderData<ChangesOutput>();
  const user = useUser();
  return (
    <FormArea>
      <title>Change log · Administration</title>
      <header className="ChangesPage-header">
        <h1 className="ChangesPage-title">Change log</h1>
        <p className="ChangesPage-description">{descriptions[user.role]}</p>
      </header>
      <ChangeLog key={first.changes[0]?.id ?? 0} first={first} path="/changes" showsRace />
    </FormArea>
  );
}
