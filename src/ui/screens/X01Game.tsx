import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';
import { dartLabel } from '../../domain/darts';
import { suggestCheckout } from '../../domain/checkout';
import { x01ToPayload } from '../../domain/game';
import { addX01Dart, deriveX01, undoX01 } from '../../domain/x01';
import type { Dart, X01Game as Game } from '../../domain/types';
import { clearCurrent, loadCurrent, saveCurrent } from '../../storage/localGame';
import { enqueue, flush } from '../../storage/outbox';
import { cachedPlayers } from '../playersCache';
import type { Navigate } from '../nav';
import Keypad from '../components/Keypad';
import Scoreboard from '../components/Scoreboard';
import '../styles/x01.css';

/** Per-player stats of this game; darts in a bust turn score 0. */
function gameAverages(g: Game) {
  const bustTurns = new Set(g.throws.filter((t) => t.isBust).map((t) => `${t.leg}:${t.playerId}:${t.turn}`));
  return g.playerIds.map((id) => {
    const mine = g.throws.filter((t) => t.playerId === id);
    const points = mine.reduce((s, t) => (bustTurns.has(`${t.leg}:${id}:${t.turn}`) ? s : s + t.score), 0);
    return { id, darts: mine.length, avg: mine.length ? (points / mine.length) * 3 : 0 };
  });
}

export default function X01Game({ navigate }: { navigate: Navigate }) {
  const [game, setGame] = useState<Game | null>(() => {
    const c = loadCurrent();
    return c && c.type === 'x01' ? c.game : null;
  });
  const [bust, setBust] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const bustTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const submitted = useRef(false); // enqueue exactly once, even with StrictMode double effects

  const names = new Map(cachedPlayers().map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? 'Player';

  const view = game ? deriveX01(game) : null;
  const finished = view?.finished ?? false;

  useEffect(() => {
    if (!game) navigate({ name: 'home' });
  }, [game, navigate]);

  useEffect(() => () => clearTimeout(bustTimer.current), []);

  // Finished: queue the result once, drop the running game, try to sync.
  useEffect(() => {
    if (!game || !view?.finished || submitted.current) return;
    submitted.current = true;
    if (!enqueue(x01ToPayload(game, 'finished', view.winnerId))) setSaveFailed(true);
    clearCurrent();
    void flush(api.putGame).catch(() => undefined);
  }, [game, view]);

  if (!game || !view) return null;

  const update = (g: Game) => {
    saveCurrent({ type: 'x01', game: g });
    setGame(g);
  };

  const onDart = (d: Dart) => {
    if (finished) return;
    const next = addX01Dart(game, d);
    update(next);
    clearTimeout(bustTimer.current);
    if (next.throws[next.throws.length - 1]?.isBust) {
      setBust(true);
      bustTimer.current = setTimeout(() => setBust(false), 1500);
    } else setBust(false);
  };

  const onUndo = () => {
    clearTimeout(bustTimer.current);
    setBust(false);
    update(undoX01(game));
  };

  const quit = () => {
    if (!window.confirm('Quit this game? It will be saved as abandoned.')) return;
    submitted.current = true;
    enqueue(x01ToPayload(game, 'abandoned', null));
    clearCurrent();
    void flush(api.putGame).catch(() => undefined);
    navigate({ name: 'home' });
  };

  if (finished) {
    const stats = gameAverages(game);
    return (
      <main className="screen x01result">
        <h1 className="x01result__title">{nameOf(view.winnerId ?? '')} wins!</h1>
        <ul className="list">
          {stats.map((s) => (
            <li key={s.id} className="list__row x01result__row">
              <span className="list__name">{nameOf(s.id)}</span>
              <span>Legs {view.legsWon[s.id]}</span>
              <span>{s.darts} darts</span>
              <span>Avg {s.avg.toFixed(1)}</span>
            </li>
          ))}
        </ul>
        {saveFailed && <p className="error">Could not save game on this device</p>}
        <button className="btn btn--primary" onClick={() => navigate({ name: 'home' })}>Done</button>
      </main>
    );
  }

  const remaining = view.remaining[view.currentPlayerId];
  const hint =
    remaining <= 170
      ? suggestCheckout(remaining, (4 - view.dartNo) as 1 | 2 | 3, game.settings.doubleOut)
      : null;

  return (
    <main className="screen x01game">
      <header className="topbar">
        <button className="btn btn--ghost" onClick={quit}>Quit</button>
        <h1>
          {game.settings.start} - Leg {view.leg}
        </h1>
      </header>
      <Scoreboard game={game} view={view} nameOf={nameOf} bust={bust} />
      <div className="x01game__info">
        {bust && <p className="x01game__bust" role="alert">BUST</p>}
        {hint && <p className="x01game__hint">Checkout: {hint.map(dartLabel).join(' ')}</p>}
      </div>
      <Keypad onDart={onDart} onUndo={onUndo} canUndo={game.throws.length > 0} />
    </main>
  );
}
