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

const router = createBrowserRouter(routes, { basename: "/admin" });

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
