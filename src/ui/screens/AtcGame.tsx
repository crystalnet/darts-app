import { useEffect, useRef, useState } from 'react';
import '../styles/atc.css';
import { api } from '../../api/client';
import { addAtcDart, deriveAtc, undoAtc } from '../../domain/atc';
import { atcToPayload } from '../../domain/game';
import type { AtcGame as AtcGameT } from '../../domain/types';
import { clearCurrent, loadCurrent, saveCurrent } from '../../storage/localGame';
import { enqueue, flush } from '../../storage/outbox';
import type { Navigate } from '../nav';
import { cachedPlayers } from '../playersCache';

const targetLabel = (t: number | null) => (t === null ? '✓' : t === 25 ? 'Bull' : String(t));

function initial(): AtcGameT | null {
  const c = loadCurrent();
  return c && c.type === 'atc' ? c.game : null;
}

export default function AtcGame({ navigate }: { navigate: Navigate }) {
  const [game, setGame] = useState<AtcGameT | null>(initial);
  const [hitFlash, setHitFlash] = useState(false);
  const [warn, setWarn] = useState(false);
  const [passTo, setPassTo] = useState<string | null>(null);
  const saving = useRef(false); // guards Save against double clicks / StrictMode
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const names = useRef(new Map(cachedPlayers().map((p) => [p.id, p.name])));
  const nameOf = (id: string) => names.current.get(id) ?? 'Player';

  useEffect(() => {
    if (!game) navigate({ name: 'home' });
  }, [game, navigate]);

  const view = game ? deriveAtc(game) : null;
  const finished = view?.finished ?? false;

  // clear the hit-flash timer on unmount
  useEffect(() => () => clearTimeout(flashTimer.current), []);

  if (!game || !view) return null;

  const apply = (next: AtcGameT, hit?: boolean) => {
    const after = deriveAtc(next);
    saveCurrent({ type: 'atc', game: next });
    setGame(next);
    if (hit) {
      setHitFlash(true);
      clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setHitFlash(false), 300);
    }
    // turn passed to someone else (only after adding a dart, not on undo)
    const passed =
      !after.finished && next.throws.length > game.throws.length && after.currentPlayerId !== view.currentPlayerId;
    setPassTo(passed ? after.currentPlayerId : null);
  };

  // Persist the final result only on explicit Save, so a mis-tapped last Hit can be undone.
  // current is kept until enqueue succeeded; otherwise the game stays recoverable.
  const save = () => {
    if (saving.current) return;
    saving.current = true;
    if (!enqueue(atcToPayload(game, 'finished'))) {
      saving.current = false;
      setWarn(true);
      return;
    }
    clearCurrent();
    flush(api.putGame).catch(() => {});
    navigate({ name: 'home' });
  };

  const quit = () => {
    if (!window.confirm('Quit this game? It will be saved as abandoned.')) return;
    // a game without any dart is not worth keeping
    if (game.throws.length > 0 && !enqueue(atcToPayload(game, 'abandoned'))) {
      setWarn(true);
      return;
    }
    clearCurrent();
    flush(api.putGame).catch(() => {});
    navigate({ name: 'home' });
  };

  if (finished) {
    const tie = view.winnerIds.length !== 1;
    return (
      <main className="screen atc-game">
        <div className="card atc-game__result">
          <div className="atc-game__winner">{tie ? 'Tie' : `${nameOf(view.winnerIds[0])} wins`}</div>
          {tie && <div>{view.winnerIds.map(nameOf).join(', ')}</div>}
          <ul className="atc-game__progress">
            {game.playerIds.map((id) => (
              <li key={id} className="atc-game__row">
                <span className="atc-game__row-name">{nameOf(id)}</span>
                <span className="atc-game__row-target">{targetLabel(view.target[id])}</span>
                <span className="atc-game__row-darts">{view.dartsUsed[id]} darts</span>
              </li>
            ))}
          </ul>
          {warn && <p className="atc-game__warn">Could not save game on this device</p>}
          <button className="btn" onClick={() => apply(undoAtc(game))}>Undo last dart</button>
          <button className="btn btn--primary" onClick={save}>Save</button>
        </div>
      </main>
    );
  }

  const cur = view.currentPlayerId;
  const target = view.target[cur];
  const multi = game.playerIds.length > 1;

  return (
    <main className="screen atc-game">
      {/* Quit lives in the top bar (as in X01), away from Hit/Miss to avoid mis-taps */}
      <header className="topbar">
        <button className="btn btn--ghost" onClick={quit}>Quit</button>
        <h1>Around the Clock</h1>
      </header>
      {warn && <p className="atc-game__warn">Could not save game on this device</p>}
      {multi && passTo === cur && <div className="atc-game__pass" role="status">Pass to {nameOf(cur)}</div>}
      <div className="atc-game__who">
        <div className="atc-game__name">{nameOf(cur)}</div>
        <div className="atc-game__darts" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span key={n} className={`atc-game__dot${n === view.dartNo ? ' is-on' : ''}`} />
          ))}
        </div>
        <div>Dart {view.dartNo}/3</div>
      </div>
      <div
        className={`atc-game__target${target === 25 ? ' atc-game__target--bull' : ''}${hitFlash ? ' is-hit' : ''}`}
        data-testid="atc-target"
      >
        {targetLabel(target)}
      </div>
      <ul className={`atc-game__progress${game.playerIds.length > 2 ? ' atc-game__progress--compact' : ''}`}>
        {game.playerIds.map((id) => (
          <li key={id} className={`atc-game__row${id === cur ? ' is-current' : ''}`}>
            <span className="atc-game__row-name">{nameOf(id)}</span>
            <span className="atc-game__row-target">{targetLabel(view.target[id])}</span>
            <span className="atc-game__row-darts">{view.dartsUsed[id]} darts</span>
          </li>
        ))}
      </ul>
      <div className="atc-game__buttons">
        <button className="btn btn--primary" onClick={() => apply(addAtcDart(game, true), true)}>Hit</button>
        <button className="btn" onClick={() => apply(addAtcDart(game, false))}>Miss</button>
      </div>
      <div className="atc-game__footer">
        <button className="btn" disabled={game.throws.length === 0} onClick={() => apply(undoAtc(game))}>Undo</button>
      </div>
    </main>
  );
}
