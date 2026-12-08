import { useEffect, useState } from 'react';
import '../styles/atc.css';
import { api, AuthError } from '../../api/client';
import type { AtcGame, Player } from '../../domain/types';
import { loadCurrent, saveCurrent } from '../../storage/localGame';
import { flush } from '../../storage/outbox';
import { finishCurrent } from '../finishCurrent';
import type { Navigate } from '../nav';
import { cachedPlayers, loadPlayers } from '../playersCache';

const MAX_PLAYERS = 6;

export default function AtcSetup({ navigate }: { navigate: Navigate }) {
  const [players, setPlayers] = useState<Player[]>(cachedPlayers);
  const [loaded, setLoaded] = useState(false);
  // selected player ids in tap order; null = untouched (then "me" is preselected)
  const [selected, setSelected] = useState<string[] | null>(null);
  const [bullFinish, setBullFinish] = useState(false);
  const [warn, setWarn] = useState(false);

  useEffect(() => {
    let alive = true;
    loadPlayers()
      .then((list) => {
        if (alive) setPlayers(list);
      })
      .catch((e) => {
        if (e instanceof AuthError) navigate({ name: 'login' });
      })
      .finally(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [navigate]);

  const sel = selected ?? players.filter((p) => p.isMe).slice(0, 1).map((p) => p.id);

  const toggle = (id: string) => {
    if (sel.includes(id)) setSelected(sel.filter((x) => x !== id));
    else if (sel.length < MAX_PLAYERS) setSelected([...sel, id]);
  };

  const start = () => {
    // an unsaved running game is queued first, never silently overwritten
    const old = loadCurrent();
    if (old) {
      if (!window.confirm('A game is in progress. Save it and start a new one?')) return;
      if (!finishCurrent(old)) {
        setWarn(true); // old game stays current
        return;
      }
    }
    const game: AtcGame = {
      id: crypto.randomUUID(),
      settings: { bullFinish },
      playerIds: sel,
      throws: [],
      startedAt: new Date().toISOString(),
    };
    saveCurrent({ type: 'atc', game });
    if (old) flush(api.putGame).catch(() => {});
    navigate({ name: 'atc-game' });
  };

  return (
    <main className="screen atc-setup">
      <header className="topbar">
        <button className="btn btn--ghost" onClick={() => navigate({ name: 'home' })}>Back</button>
        <h1>Around the Clock</h1>
      </header>

      {players.length === 0 && loaded ? (
        <div className="card atc-setup__empty">
          <p>No players yet. Add some first.</p>
          <button className="btn btn--primary" onClick={() => navigate({ name: 'players' })}>Players</button>
        </div>
      ) : (
        <>
          <p className="atc-setup__hint">Pick 1-{MAX_PLAYERS} players in throwing order.</p>
          <ul className="atc-setup__list">
            {players.map((p) => {
              const pos = sel.indexOf(p.id);
              return (
                <li key={p.id}>
                  <button
                    className={`btn atc-setup__player${pos >= 0 ? ' is-on' : ''}`}
                    aria-pressed={pos >= 0}
                    onClick={() => toggle(p.id)}
                  >
                    <span className="atc-setup__order">{pos >= 0 ? pos + 1 : ''}</span>
                    {p.name}
                  </button>
                </li>
              );
            })}
          </ul>
          <label className="atc-setup__toggle">
            <input type="checkbox" checked={bullFinish} onChange={(e) => setBullFinish(e.target.checked)} />
            Finish on bull (after 20)
          </label>
          {warn && <p className="atc-game__warn">Could not save game on this device</p>}
          <button className="btn btn--primary atc-setup__start" disabled={sel.length === 0} onClick={start}>
            Start
          </button>
        </>
      )}
    </main>
  );
}
