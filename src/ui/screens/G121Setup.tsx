import { useState } from 'react';
import { api } from '../../api/client';
import type { DartLimit, G121Game } from '../../domain/game121';
import { loadCurrent, saveCurrent } from '../../storage/localGame';
import { flush } from '../../storage/outbox';
import { recordGameStart } from '../../storage/recentPlayers';
import { finishCurrent } from '../finishCurrent';
import PlayerPicker, { initialSelection } from '../components/PlayerPicker';
import { Banner, Field, Segmented } from '../ds/molecules';
import { ConfirmSheet } from '../ds/components/ConfirmSheet';
import { SetupLayout } from '../ds/templates/SetupLayout';
import type { Navigate } from '../nav';

type Limit = 9 | 12 | 15 | 'off';
const LIMITS: { value: Limit; label: string }[] = [
  { value: 9, label: '9' },
  { value: 12, label: '12' },
  { value: 15, label: '15' },
  { value: 'off', label: 'Off' },
];
const MULTI_ROUNDS = [1, 3, 5].map((n) => ({ value: n, label: String(n) }));
const SOLO_ROUNDS = [5, 10, 20].map((n) => ({ value: n, label: String(n) }));

export default function G121Setup({ navigate }: { navigate: Navigate }) {
  const [selected, setSelected] = useState<string[]>(() => initialSelection('121'));
  const [limit, setLimit] = useState<Limit>(9);
  const [roundsToWin, setRoundsToWin] = useState(3);
  const [soloRounds, setSoloRounds] = useState(10);
  const [saveFailed, setSaveFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const solo = selected.length === 1;
  const canStart = selected.length >= 1;

  const begin = () => {
    if (!canStart) return;
    // an unsaved running game is queued first, never silently overwritten
    if (loadCurrent()) setConfirming(true);
    else launch();
  };

  const launch = () => {
    const old = loadCurrent();
    if (old && !finishCurrent(old)) {
      setConfirming(false);
      setSaveFailed(true); // old game stays current
      return;
    }
    const game: G121Game = {
      id: crypto.randomUUID(),
      settings: { start: 121, dartLimit: (limit === 'off' ? null : limit) as DartLimit, roundsToWin, soloRounds },
      playerIds: selected,
      throws: [],
      startedAt: new Date().toISOString(),
    };
    saveCurrent({ type: '121', game });
    recordGameStart('121', selected);
    if (old) void flush(api.putGame).catch(() => undefined);
    navigate({ name: '121-game' });
  };

  return (
    <SetupLayout
      title="121 setup"
      gameKey="121"
      onBack={() => navigate({ name: 'home' })}
      startLabel="Start game"
      onStart={begin}
      startDisabled={!canStart}
    >
      <Field label="Darts per round">
        <Segmented label="Darts per round" options={LIMITS} value={limit} onChange={setLimit} />
      </Field>
      {solo ? (
        <Field label="Rounds">
          <Segmented label="Rounds" options={SOLO_ROUNDS} value={soloRounds} onChange={setSoloRounds} />
        </Field>
      ) : (
        <Field label="Rounds to win">
          <Segmented label="Rounds to win" options={MULTI_ROUNDS} value={roundsToWin} onChange={setRoundsToWin} />
        </Field>
      )}

      <PlayerPicker type="121" selected={selected} setSelected={setSelected} navigate={navigate} />

      {saveFailed && <Banner tone="bust">Could not save game on this device</Banner>}
      <ConfirmSheet
        open={confirming}
        title="Replace the running game?"
        body="It is saved first, then a new game starts."
        confirmLabel="Start new game"
        onConfirm={launch}
        onCancel={() => setConfirming(false)}
      />
    </SetupLayout>
  );
}
