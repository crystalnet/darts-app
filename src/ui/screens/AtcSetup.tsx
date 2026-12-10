import { useState } from 'react';
import { api } from '../../api/client';
import type { AtcGame, AtcRing } from '../../domain/types';
import { loadCurrent, saveCurrent } from '../../storage/localGame';
import { flush } from '../../storage/outbox';
import { recordGameStart } from '../../storage/recentPlayers';
import { finishCurrent } from '../finishCurrent';
import PlayerPicker, { initialSelection } from '../components/PlayerPicker';
import { Banner, Field, Segmented, SettingRow } from '../ds/molecules';
import { ConfirmSheet } from '../ds/components/ConfirmSheet';
import { SetupLayout } from '../ds/templates/SetupLayout';
import type { Navigate } from '../nav';

export default function AtcSetup({ navigate }: { navigate: Navigate }) {
  // selected player ids in tap order (= throw order)
  const [selected, setSelected] = useState<string[]>(() => initialSelection('atc'));
  const [bullFinish, setBullFinish] = useState(false);
  const [ring, setRing] = useState<AtcRing>('any');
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
    const game: AtcGame = {
      id: crypto.randomUUID(),
      // `ring` is only stored when it is not the default, so old and new 'any' games look alike
      settings: ring === 'any' ? { bullFinish } : { bullFinish, ring },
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
    <SetupLayout
      title="Around the Clock"
      gameKey="atc"
      onBack={() => navigate({ name: 'home' })}
      onStart={start}
      startDisabled={selected.length === 0}
    >
      <PlayerPicker type="atc" selected={selected} setSelected={setSelected} navigate={navigate} />
      <Field label="Hit counts in">
        <Segmented
          label="Hit counts in"
          options={[
            { value: 'any' as AtcRing, label: 'Any' },
            { value: 'double' as AtcRing, label: 'Doubles' },
            { value: 'triple' as AtcRing, label: 'Triples' },
          ]}
          value={ring}
          onChange={setRing}
        />
      </Field>
      <SettingRow label="Finish on bull (after 20)" checked={bullFinish} onChange={setBullFinish} />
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
