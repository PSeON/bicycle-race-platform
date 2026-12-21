import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { routes } from "~/routes";
import "~/styles/global.scss";

const root = document.getElementById("root");
if (root === null) {
  throw new Error("The page has no root element.");
}

const basename = "/admin";

// The design page exists only in development. A build leaves its code out.
const router =
  import.meta.env.DEV && window.location.pathname.startsWith("/admin/design")
    ? createBrowserRouter(
        [
          {
            path: "/design",
            Component: (await import("~/design/DesignPage")).DesignPage,
          },
        ],
        { basename },
      )
    : createBrowserRouter(routes, { basename });

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
