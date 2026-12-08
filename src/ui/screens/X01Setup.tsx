import { useEffect, useState } from 'react';
import { AuthError } from '../../api/client';
import { saveCurrent } from '../../storage/localGame';
import type { Player, X01Game } from '../../domain/types';
import { cachedPlayers, loadPlayers } from '../playersCache';
import type { Navigate } from '../nav';
import '../styles/x01.css';

const STARTS = [301, 401, 501, 701];
const LEGS = [1, 2, 3, 5];

export default function X01Setup({ navigate }: { navigate: Navigate }) {
  const [players, setPlayers] = useState<Player[]>(() => cachedPlayers());
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [start, setStart] = useState<number | 'custom'>(501);
  const [custom, setCustom] = useState('');
  const [doubleOut, setDoubleOut] = useState(true);
  const [doubleIn, setDoubleIn] = useState(false);
  const [legsToWin, setLegsToWin] = useState(1);

  useEffect(() => {
    let alive = true;
    loadPlayers()
      .then((list) => {
        if (!alive) return;
        setPlayers(list);
        // "me" goes first by default
        const me = list.find((p) => p.isMe);
        setSelected((s) => (s.length === 0 && me ? [me.id] : s));
        setLoaded(true);
      })
      .catch((e) => {
        if (!alive) return;
        if (e instanceof AuthError) navigate({ name: 'login' });
        else setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [navigate]);

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 6 ? s : [...s, id]));

  const customNum = Number(custom);
  const customValid = /^\d+$/.test(custom) && customNum >= 2 && customNum <= 1001;
  const startValue = start === 'custom' ? customNum : start;
  const canStart = selected.length >= 1 && (start !== 'custom' || customValid);

  const begin = () => {
    if (!canStart) return;
    const game: X01Game = {
      id: crypto.randomUUID(),
      settings: { start: startValue, doubleOut, doubleIn, legsToWin },
      playerIds: selected,
      throws: [],
      startedAt: new Date().toISOString(),
    };
    saveCurrent({ type: 'x01', game });
    navigate({ name: 'x01-game' });
  };

  const chip = (on: boolean) => `btn x01setup__chip${on ? ' is-on' : ''}`;

  return (
    <main className="screen x01setup">
      <header className="topbar">
        <button className="btn btn--ghost" onClick={() => navigate({ name: 'home' })}>Back</button>
        <h1>X01 setup</h1>
      </header>

      <section className="card x01setup__section">
        <h2 className="x01setup__h">Start score</h2>
        <div className="x01setup__chips">
          {STARTS.map((s) => (
            <button key={s} className={chip(start === s)} aria-pressed={start === s} onClick={() => setStart(s)}>
              {s}
            </button>
          ))}
          <button className={chip(start === 'custom')} aria-pressed={start === 'custom'} onClick={() => setStart('custom')}>
            Custom
          </button>
        </div>
        {start === 'custom' && (
          <input
            className="input"
            inputMode="numeric"
            placeholder="2 - 1001"
            aria-label="Custom start score"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
          />
        )}
      </section>

      <section className="card x01setup__section">
        <div className="x01setup__chips">
          <button className={chip(doubleOut)} aria-pressed={doubleOut} onClick={() => setDoubleOut(!doubleOut)}>
            Double out
          </button>
          <button className={chip(doubleIn)} aria-pressed={doubleIn} onClick={() => setDoubleIn(!doubleIn)}>
            Double in
          </button>
        </div>
        <h2 className="x01setup__h">Legs to win</h2>
        <div className="x01setup__chips">
          {LEGS.map((l) => (
            <button key={l} className={chip(legsToWin === l)} aria-pressed={legsToWin === l} onClick={() => setLegsToWin(l)}>
              {l}
            </button>
          ))}
        </div>
      </section>

      <section className="card x01setup__section">
        <h2 className="x01setup__h">Players (throw order)</h2>
        {players.length === 0 && loaded ? (
          <div className="x01setup__empty">
            <p>No players yet. Add players first.</p>
            <button className="btn btn--primary" onClick={() => navigate({ name: 'players' })}>Go to Players</button>
          </div>
        ) : (
          <ul className="list">
            {players.map((p) => {
              const idx = selected.indexOf(p.id);
              return (
                <li key={p.id}>
                  <button
                    className={`btn x01setup__player${idx >= 0 ? ' is-on' : ''}`}
                    aria-pressed={idx >= 0}
                    onClick={() => toggle(p.id)}
                  >
                    <span className="x01setup__order">{idx >= 0 ? idx + 1 : ''}</span>
                    <span>{p.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <button className="btn btn--primary x01setup__start" disabled={!canStart} onClick={begin}>
        Start game
      </button>
    </main>
  );
}
