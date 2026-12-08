import type { Navigate } from '../nav';

// Placeholder: replaced by a later task.
export default function Stats({ navigate }: { navigate: Navigate }) {
  return (
    <main className="screen">
      <header className="topbar">
        <button className="btn btn--ghost" onClick={() => navigate({ name: 'home' })}>Back</button>
        <h1>Stats</h1>
      </header>
    </main>
  );
}
