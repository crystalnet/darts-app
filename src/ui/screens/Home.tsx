import { loadCurrent } from '../../storage/localGame';
import { pending } from '../../storage/outbox';
import type { Navigate } from '../nav';

export default function Home({ navigate }: { navigate: Navigate; syncTick?: number }) {
  const current = loadCurrent();
  const queued = pending().length;

  return (
    <main className="screen home">
      <h1 className="home__title">Darts</h1>
      {queued > 0 && (
        <p className="home__badge" data-testid="pending-badge">
          {queued} pending sync
        </p>
      )}
      {current && (
        <button
          className="btn btn--gold home__resume"
          onClick={() => navigate({ name: current.type === 'x01' ? 'x01-game' : 'atc-game' })}
        >
          Resume game
          <small>{current.type === 'x01' ? 'X01' : 'Around the Clock'}</small>
        </button>
      )}
      <div className="home__grid">
        <button className="btn btn--primary" onClick={() => navigate({ name: 'atc-setup' })}>
          Around the Clock
        </button>
        <button className="btn btn--primary" onClick={() => navigate({ name: 'x01-setup' })}>
          X01
        </button>
        <button className="btn" onClick={() => navigate({ name: 'stats' })}>Stats</button>
        <button className="btn" onClick={() => navigate({ name: 'history' })}>History</button>
        <button className="btn" onClick={() => navigate({ name: 'players' })}>Players</button>
      </div>
    </main>
  );
}
