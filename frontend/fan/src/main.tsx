import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { reloadWhenFilesAreMissing } from '~/missingFiles';
import { loadFromApi } from '~/publicApi';
import { createRoutes } from '~/routes';
import '~/styles/global.scss';

const root = document.getElementById('root');
if (root === null) {
  throw new Error('The page has no root element.');
}

reloadWhenFilesAreMissing();

// The design pages exist only in development. A build leaves their code out.
const router =
  import.meta.env.DEV && window.location.pathname.startsWith('/design')
    ? (await import('~/design/designRouter')).createDesignRouter()
    : createBrowserRouter(createRoutes(loadFromApi));

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
