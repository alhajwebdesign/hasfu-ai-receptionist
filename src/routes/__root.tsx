import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "~/styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Hasfu Food Empire — AI Receptionist" },
      {
        name: "description",
        content:
          "Hasfu Food Empire — Premium Swahili cuisine in Dar es Salaam, Tanzania. Chat with Hasfu Assistant to view the menu, check hours, or reserve a table.",
      },
      { name: "theme-color", content: "#1a1410" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      {
        rel: "icon",
        href: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🍽️</text></svg>",
      },
    ],
  }),
  notFoundComponent: () => <div>Page not found</div>,
  component: RootComponent,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-dvh">
      <head>
        <HeadContent />
      </head>
      <body className="h-dvh">
        {children}
        <Scripts />
      </body>
    </html>
  );
}
