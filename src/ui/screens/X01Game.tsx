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
import { DartInput } from '../ds/components/DartInput';
import { Scoreboard } from '../ds/components/Scoreboard';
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
  const [bustId, setBustId] = useState<string | null>(null); // player who just busted
  const [notice, setNotice] = useState<string | null>(null); // last visit total / leg won
  const [saveFailed, setSaveFailed] = useState(false);
  const bustTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const submitted = useRef(false); // Save enqueues exactly once (double taps / StrictMode)

  const names = new Map(cachedPlayers().map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? 'Player';

  const view = game ? deriveX01(game) : null;
  const finished = view?.finished ?? false;

  useEffect(() => {
    if (!game) navigate({ name: 'home' });
  }, [game, navigate]);

  useEffect(() => () => clearTimeout(bustTimer.current), []);

  if (!game || !view) return null;

  const update = (g: Game) => {
    saveCurrent({ type: 'x01', game: g });
    setGame(g);
  };

  const clearFlash = () => {
    clearTimeout(bustTimer.current);
    setBustId(null);
    setNotice(null);
  };

  const onDart = (d: Dart) => {
    if (finished) return;
    const next = addX01Dart(game, d);
    update(next);
    clearFlash();
    const last = next.throws[next.throws.length - 1];
    const nv = deriveX01(next);
    if (last.isBust) setBustId(last.playerId);
    // a turn ends on bust, third dart or a won leg: show what it scored
    if (last.isBust || last.dartNo === 3 || nv.leg !== view.leg) {
      const total = last.isBust
        ? 0
        : next.throws
            .filter((t) => t.leg === last.leg && t.playerId === last.playerId && t.turn === last.turn)
            .reduce((sum, t) => sum + t.score, 0);
      setNotice(nv.leg !== view.leg ? `Leg to ${nameOf(last.playerId)}` : `${nameOf(last.playerId)}: ${total}`);
    }
    bustTimer.current = setTimeout(() => {
      setBustId(null);
      setNotice(null);
    }, 2000);
  };

  const onUndo = () => {
    clearFlash();
    update(undoX01(game));
  };

  // Finished game stays as `current` until saved, so the checkout dart can still be undone.
  const save = () => {
    if (submitted.current || !view.winnerId) return;
    submitted.current = true;
    if (!enqueue(x01ToPayload(game, 'finished', view.winnerId))) {
      submitted.current = false; // keep the running game so Save can be retried
      setSaveFailed(true);
      return;
    }
    clearCurrent();
    void flush(api.putGame).catch(() => undefined);
    navigate({ name: 'home' });
  };

  const quit = () => {
    if (!window.confirm('Quit this game? It will be saved as abandoned.')) return;
    // a game without any dart is not worth keeping
    if (game.throws.length > 0 && !enqueue(x01ToPayload(game, 'abandoned', null))) {
      setSaveFailed(true); // stay here, game stays running
      return;
    }
    submitted.current = true;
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
        <button className="btn btn--primary" onClick={save}>Save</button>
        <button className="btn" onClick={onUndo}>Undo last dart</button>
      </main>
    );
  }

  const remaining = view.remaining[view.currentPlayerId];
  const { doubleIn, doubleOut, start } = game.settings;
  const notIn = doubleIn && remaining === start;
  const hint =
    remaining <= 170 && !notIn
      ? suggestCheckout(remaining, (4 - view.dartNo) as 1 | 2 | 3, doubleOut)
      : null;

  return (
    <main className="screen x01game">
      <header className="topbar">
        <button className="btn btn--ghost" onClick={quit}>Quit</button>
        <h1>
          {start} - Leg {view.leg}
        </h1>
        {doubleIn && <span className="x01game__badge">DI</span>}
        {doubleOut && <span className="x01game__badge">DO</span>}
      </header>
      <Scoreboard game={game} view={view} nameOf={nameOf} bustPlayerId={bustId} />
      <div className="x01game__info">
        {bustId && <p className="x01game__bust" role="alert">BUST</p>}
        {notice && <p className="x01game__notice">{notice}</p>}
        {saveFailed && <p className="error">Could not save game on this device</p>}
        {hint && <p className="x01game__hint">Checkout: {hint.map(dartLabel).join(' ')}</p>}
      </div>
      <DartInput onDart={onDart} />
      {/* temporary Undo until GameLayout (A13) owns it */}
      <button className="btn" disabled={game.throws.length === 0} onClick={onUndo}>Undo</button>
    </main>
  );
}
