import { Link } from 'react-router';
import { PageTitle } from '~/atoms/PageTitle';
import { SectionColumns } from '~/components/SectionColumns';
import { paths } from '~/paths';
import { PageBand } from '~/sections/PageBand';

type ProblemPageProps = { readonly isNotFound: boolean };

/** Shown instead of a page that does not exist or could not be loaded. */
export function ProblemPage({ isNotFound }: ProblemPageProps) {
  const title = isNotFound ? 'Page not found' : 'This page could not be loaded';
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <PageBand title={title} />
      <SectionColumns>
        <p>
          {isNotFound
            ? 'The address may be wrong, or the race has not been published yet.'
            : 'Check your connection, then try again. Results that were already recorded are safe.'}
        </p>
        <p>
          {isNotFound ? (
            <Link to={paths.races()}>See all races</Link>
          ) : (
            // An empty address means this page, loaded again from the start.
            <a href="">Try again</a>
          )}
        </p>
      </SectionColumns>
    </>
  );
}
