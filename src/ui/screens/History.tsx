import type { Navigate } from '../nav';

// Placeholder: replaced by a later task.
export default function History({ navigate }: { navigate: Navigate }) {
  return (
    <main className="screen">
      <header className="topbar">
        <button className="btn btn--ghost" onClick={() => navigate({ name: 'home' })}>Back</button>
        <h1>History</h1>
      </header>
    </main>
  );
}
