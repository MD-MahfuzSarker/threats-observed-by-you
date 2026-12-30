"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main>
      <h1>This page could not be loaded</h1>
      <p>The database may be unavailable. Site owners can check <a href="/api/health">/api/health</a>.</p>
      <button className="button" onClick={reset}>Try again</button>
    </main>
  );
}
