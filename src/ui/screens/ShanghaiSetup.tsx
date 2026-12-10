import { useState } from 'react';
import { api } from '../../api/client';
import type { ShanghaiGame } from '../../domain/shanghai';
import { loadCurrent, saveCurrent } from '../../storage/localGame';
import { flush } from '../../storage/outbox';
import { recordGameStart } from '../../storage/recentPlayers';
import { finishCurrent } from '../finishCurrent';
import PlayerPicker, { initialSelection } from '../components/PlayerPicker';
import { Banner, Field, Segmented } from '../ds/molecules';
import { ConfirmSheet } from '../ds/components/ConfirmSheet';
import { SetupLayout } from '../ds/templates/SetupLayout';
import type { Navigate } from '../nav';

const ROUNDS = [
  { value: 7, label: '7' },
  { value: 20, label: '20' },
] as const;

export default function ShanghaiSetup({ navigate }: { navigate: Navigate }) {
  // selected player ids in tap order (= throw order)
  const [selected, setSelected] = useState<string[]>(() => initialSelection('shanghai'));
  const [rounds, setRounds] = useState<7 | 20>(7);
  const [warn, setWarn] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const start = () => {
    if (selected.length === 0) return;
    // an unsaved running game is queued first, never silently overwritten
    if (loadCurrent()) setConfirming(true);
    else launch();
  };

  const launch = () => {
    const old = loadCurrent();
    if (old && !finishCurrent(old)) {
      setConfirming(false);
      setWarn(true); // old game stays current
      return;
    }
    const game: ShanghaiGame = {
      id: crypto.randomUUID(),
      settings: { rounds },
      playerIds: selected,
      throws: [],
      startedAt: new Date().toISOString(),
    };
    saveCurrent({ type: 'shanghai', game });
    recordGameStart('shanghai', selected);
    if (old) flush(api.putGame).catch(() => {});
    navigate({ name: 'shanghai-game' });
  };

  return (
    <SetupLayout
      title="Shanghai"
      gameKey="shanghai"
      onBack={() => navigate({ name: 'home' })}
      onStart={start}
      startDisabled={selected.length === 0}
    >
      <Field label="Rounds">
        <Segmented label="Rounds" options={[...ROUNDS]} value={rounds} onChange={setRounds} />
      </Field>
      <PlayerPicker type="shanghai" selected={selected} setSelected={setSelected} navigate={navigate} />
      {warn && <Banner tone="bust">Could not save game on this device</Banner>}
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
