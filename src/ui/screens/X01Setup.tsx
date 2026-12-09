import { useState } from 'react';
import { api } from '../../api/client';
import { loadCurrent, saveCurrent } from '../../storage/localGame';
import { flush } from '../../storage/outbox';
import { recordGameStart } from '../../storage/recentPlayers';
import { finishCurrent } from '../finishCurrent';
import type { X01Game } from '../../domain/types';
import PlayerPicker, { initialSelection } from '../components/PlayerPicker';
import type { Navigate } from '../nav';
import '../styles/x01.css';

const STARTS = [301, 401, 501, 701];
const LEGS = [1, 2, 3, 5];

export default function X01Setup({ navigate }: { navigate: Navigate }) {
  const [selected, setSelected] = useState<string[]>(() => initialSelection('x01'));
  const [start, setStart] = useState<number | 'custom'>(501);
  const [custom, setCustom] = useState('');
  const [doubleOut, setDoubleOut] = useState(true);
  const [doubleIn, setDoubleIn] = useState(false);
  const [legsToWin, setLegsToWin] = useState(1);
  const [saveFailed, setSaveFailed] = useState(false);

  const customNum = Number(custom);
  const customValid = /^\d+$/.test(custom) && customNum >= 2 && customNum <= 1001;
  const startValue = start === 'custom' ? customNum : start;
  const canStart = selected.length >= 1 && (start !== 'custom' || customValid);

  const begin = () => {
    if (!canStart) return;
    // an unsaved running game is queued first, never silently overwritten
    const old = loadCurrent();
    if (old) {
      if (!window.confirm('A game is in progress. Save it and start a new one?')) return;
      if (!finishCurrent(old)) {
        setSaveFailed(true); // old game stays current
        return;
      }
    }
    const game: X01Game = {
      id: crypto.randomUUID(),
      settings: { start: startValue, doubleOut, doubleIn, legsToWin },
      playerIds: selected,
      throws: [],
      startedAt: new Date().toISOString(),
    };
    saveCurrent({ type: 'x01', game });
    recordGameStart('x01', selected);
    if (old) void flush(api.putGame).catch(() => undefined);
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

      <PlayerPicker type="x01" selected={selected} setSelected={setSelected} navigate={navigate} />

      <div className="setup-footer">
        {saveFailed && <p className="error">Could not save game on this device</p>}
        <button className="btn btn--primary x01setup__start" disabled={!canStart} onClick={begin}>
          Start game
        </button>
      </div>
    </main>
  );
}
