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
  const [saveFailed, setSaveFailed] = useState(false);
  const [passTo, setPassTo] = useState<string | null>(null);
  const finalised = useRef(false);
  const names = useRef(new Map(cachedPlayers().map((p) => [p.id, p.name])));
  const nameOf = (id: string) => names.current.get(id) ?? 'Player';

  useEffect(() => {
    if (!game) navigate({ name: 'home' });
  }, [game, navigate]);

  const view = game ? deriveAtc(game) : null;
  const finished = view?.finished ?? false;

  // Finished: enqueue exactly once (ref guards StrictMode double effects), clear, flush.
  useEffect(() => {
    if (!game || !finished || finalised.current) return;
    finalised.current = true;
    if (!enqueue(atcToPayload(game, 'finished'))) setSaveFailed(true);
    clearCurrent();
    flush(api.putGame).catch(() => {});
  }, [game, finished]);

  if (!game || !view) return null;

  const apply = (next: AtcGameT, hit?: boolean) => {
    const after = deriveAtc(next);
    saveCurrent({ type: 'atc', game: next });
    setGame(next);
    if (hit) {
      setHitFlash(true);
      setTimeout(() => setHitFlash(false), 300);
    }
    // turn passed to someone else (only after adding a dart, not on undo)
    const passed =
      !after.finished && next.throws.length > game.throws.length && after.currentPlayerId !== view.currentPlayerId;
    setPassTo(passed ? after.currentPlayerId : null);
  };

  const quit = () => {
    if (!window.confirm('Quit this game? It will be saved as abandoned.')) return;
    finalised.current = true;
    enqueue(atcToPayload(game, 'abandoned'));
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
          {saveFailed && <p className="atc-game__warn">Could not save game on this device</p>}
          <button className="btn btn--primary" onClick={() => navigate({ name: 'home' })}>Home</button>
        </div>
      </main>
    );
  }

  const cur = view.currentPlayerId;
  const target = view.target[cur];
  const multi = game.playerIds.length > 1;

  return (
    <main className="screen atc-game">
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
      <ul className="atc-game__progress">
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
        <button className="btn btn--danger" onClick={quit}>Quit</button>
      </div>
    </main>
  );
}
