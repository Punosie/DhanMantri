import { Link, useRouteError } from "react-router";

export default function NotFound() {
  return (
    <div className="page grid min-h-[60vh] content-center justify-items-start gap-5">
      <h1 className="text-5xl">This page does not exist</h1>
      <p className="text-lg text-muted">The address may be mistyped, or the page may have moved.</p>
      <Link to="/market" className="button button-primary">Go to the market</Link>
    </div>
  );
}

/** Shown when a page crashes or its code cannot load, for example after a new release. */
export function PageError() {
  console.error(useRouteError());
  return (
    <div className="page grid min-h-[60vh] content-center justify-items-start gap-5" role="alert">
      <h1 className="text-5xl">This page could not open</h1>
      <p className="text-lg text-muted">Your connection may have dropped, or a new version was just released.</p>
      <button type="button" className="button button-primary" onClick={() => window.location.reload()}>Reload the page</button>
    </div>
  );
}
