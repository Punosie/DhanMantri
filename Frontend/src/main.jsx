import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import "./index.css";
import Layout from "./components/Layout";
import { AccountProvider } from "./lib/account";
import { queryClient } from "./lib/queries";
import Home from "./pages/Home";
import NotFound, { PageError } from "./pages/NotFound";

const page = (load) => () => load().then((module) => ({ Component: module.default }));

const router = createBrowserRouter([
  {
    Component: Layout,
    children: [
      {
        ErrorBoundary: PageError,
        children: [
          { index: true, Component: Home },
          { path: "market", lazy: page(() => import("./pages/Market")) },
          { path: "stocks/:slug", lazy: page(() => import("./pages/Stock")) },
          { path: "screener", lazy: page(() => import("./pages/Screener")) },
          { path: "compare", lazy: page(() => import("./pages/Compare")) },
          { path: "portfolio", lazy: page(() => import("./pages/Portfolio")) },
          { path: "*", Component: NotFound },
        ],
      },
    ],
  },
]);

// Real-user page load metrics, only on Vercel builds
const SpeedInsights = import.meta.env.VITE_VERCEL_ENV
  ? lazy(() => import("@vercel/speed-insights/react").then((m) => ({ default: m.SpeedInsights })))
  : () => null;

const root = createRoot(document.getElementById("root"));
const render = () => root.render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AccountProvider>
        <RouterProvider router={router} />
      </AccountProvider>
    </QueryClientProvider>
    <Suspense fallback={null}><SpeedInsights /></Suspense>
  </StrictMode>,
);

// Keep the prerendered page on screen until this page's own code has arrived
if (router.state.initialized) render();
else {
  const stop = router.subscribe((state) => {
    if (!state.initialized) return;
    stop();
    render();
  });
}
