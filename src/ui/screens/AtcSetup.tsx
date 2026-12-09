import { useState } from 'react';
import '../styles/atc.css';
import { api } from '../../api/client';
import type { AtcGame } from '../../domain/types';
import { loadCurrent, saveCurrent } from '../../storage/localGame';
import { flush } from '../../storage/outbox';
import { recordGameStart } from '../../storage/recentPlayers';
import { finishCurrent } from '../finishCurrent';
import PlayerPicker, { initialSelection } from '../components/PlayerPicker';
import type { Navigate } from '../nav';

export default function AtcSetup({ navigate }: { navigate: Navigate }) {
  // selected player ids in tap order (= throw order)
  const [selected, setSelected] = useState<string[]>(() => initialSelection('atc'));
  const [bullFinish, setBullFinish] = useState(false);
  const [warn, setWarn] = useState(false);

  const start = () => {
    if (selected.length === 0) return;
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
      playerIds: selected,
      throws: [],
      startedAt: new Date().toISOString(),
    };
    saveCurrent({ type: 'atc', game });
    recordGameStart('atc', selected);
    if (old) flush(api.putGame).catch(() => {});
    navigate({ name: 'atc-game' });
  };

  return (
    <main className="screen atc-setup">
      <header className="topbar">
        <button className="btn btn--ghost" onClick={() => navigate({ name: 'home' })}>Back</button>
        <h1>Around the Clock</h1>
      </header>

      <PlayerPicker type="atc" selected={selected} setSelected={setSelected} navigate={navigate} />

      <label className="atc-setup__toggle">
        <input type="checkbox" checked={bullFinish} onChange={(e) => setBullFinish(e.target.checked)} />
        Finish on bull (after 20)
      </label>
      <div className="setup-footer">
        {warn && <p className="atc-game__warn">Could not save game on this device</p>}
        <button className="btn btn--primary atc-setup__start" disabled={selected.length === 0} onClick={start}>
          Start
        </button>
      </div>
    </main>
  );
}
