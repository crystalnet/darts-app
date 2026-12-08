import type { Navigate } from '../nav';

// Placeholder: replaced by a later task.
export default function X01Game({ navigate }: { navigate: Navigate }) {
  return (
    <main className="screen">
      <header className="topbar">
        <button className="btn btn--ghost" onClick={() => navigate({ name: 'home' })}>Back</button>
        <h1>X01 game</h1>
      </header>
    </main>
  );
}
