import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, AuthError } from '../../api/client';
import type { Player } from '../../domain/types';
import type { Navigate } from '../nav';
import { cachePlayers, loadPlayers } from '../playersCache';

export default function Players({ navigate }: { navigate: Navigate }) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState('');

  const busy = useRef(false);

  useEffect(() => {
    let alive = true;
    loadPlayers()
      .then((l) => {
        if (!alive) return;
        // merge by id: server list plus anything added locally while loading
        setPlayers((prev) => {
          const ids = new Set(l.map((p) => p.id));
          return [...l, ...prev.filter((p) => !ids.has(p.id))];
        });
      })
      .catch((e) => {
        if (alive && e instanceof AuthError) navigate({ name: 'login' });
      });
    return () => {
      alive = false;
    };
  }, [navigate]);

  // single in-flight guard for all mutations; state updates are functional so none are lost
  async function run(fn: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setError('');
    try {
      await fn();
    } catch (e) {
      if (e instanceof AuthError) navigate({ name: 'login' });
      else setError('Could not save. Check your connection.');
    } finally {
      busy.current = false;
    }
  }

  function update(fn: (prev: Player[]) => Player[]) {
    setPlayers((prev) => {
      const next = fn(prev);
      cachePlayers(next);
      return next;
    });
  }

  function add(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n || busy.current) return;
    const p: Player = { id: crypto.randomUUID(), name: n, isMe: false };
    void run(async () => {
      await api.addPlayer(p);
      update((prev) => [...prev, p]);
      setName('');
    });
  }

  function rename() {
    if (!editing) return;
    const n = editing.name.trim();
    const { id } = editing;
    if (!n) return;
    void run(async () => {
      await api.updatePlayer(id, { name: n });
      update((prev) => prev.map((p) => (p.id === id ? { ...p, name: n } : p)));
      setEditing(null);
    });
  }

  function markMe(id: string) {
    void run(async () => {
      // the server clears the previous "me" atomically
      await api.updatePlayer(id, { isMe: true });
      update((prev) => prev.map((p) => ({ ...p, isMe: p.id === id })));
    });
  }

  return (
    <main className="screen players">
      <header className="topbar">
        <button className="btn btn--ghost" onClick={() => navigate({ name: 'home' })}>Back</button>
        <h1>Players</h1>
      </header>
      <form className="players__add" onSubmit={add}>
        <input
          className="input"
          aria-label="New player name"
          placeholder="New player name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn btn--primary" type="submit" disabled={!name.trim()}>Add</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="list">
        {players.map((p) => (
          <li className="list__row" key={p.id}>
            {editing?.id === p.id ? (
              <>
                <input
                  className="input"
                  aria-label="Player name"
                  value={editing.name}
                  onChange={(e) => setEditing({ id: p.id, name: e.target.value })}
                  autoFocus
                />
                <button className="btn btn--primary" onClick={rename}>Save</button>
              </>
            ) : (
              <>
                <span className="list__name">{p.name}</span>
                <button
                  className={`btn players__me${p.isMe ? ' is-on' : ''}`}
                  aria-pressed={p.isMe}
                  onClick={() => markMe(p.id)}
                >
                  {p.isMe ? 'Me' : 'Mark me'}
                </button>
                <button className="btn" onClick={() => setEditing({ id: p.id, name: p.name })}>Rename</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
