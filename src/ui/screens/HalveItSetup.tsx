import { useState } from 'react';
import { api } from '../../api/client';
import { DEFAULT_HALVE_IT_TARGETS, targetLabel, type HalveItGame } from '../../domain/halveIt';
import { loadCurrent, saveCurrent } from '../../storage/localGame';
import { flush } from '../../storage/outbox';
import { recordGameStart } from '../../storage/recentPlayers';
import { finishCurrent } from '../finishCurrent';
import PlayerPicker, { initialSelection } from '../components/PlayerPicker';
import { Banner, EmptyNote, Field } from '../ds/molecules';
import { ConfirmSheet } from '../ds/components/ConfirmSheet';
import { SetupLayout } from '../ds/templates/SetupLayout';
import type { Navigate } from '../nav';

const TARGETS = DEFAULT_HALVE_IT_TARGETS;

export default function HalveItSetup({ navigate }: { navigate: Navigate }) {
  const [selected, setSelected] = useState<string[]>(() => initialSelection('halveit'));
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
    const game: HalveItGame = {
      id: crypto.randomUUID(),
      settings: { targets: TARGETS },
      playerIds: selected,
      throws: [],
      startedAt: new Date().toISOString(),
    };
    saveCurrent({ type: 'halveit', game });
    recordGameStart('halveit', selected);
    if (old) void flush(api.putGame).catch(() => undefined);
    navigate({ name: 'halveit-game' });
  };

  return (
    <SetupLayout
      title="Halve-It setup"
      gameKey="halveit"
      onBack={() => navigate({ name: 'home' })}
      startLabel="Start game"
      onStart={start}
      startDisabled={selected.length === 0}
    >
      <Field label="Targets">
        <EmptyNote>{`${TARGETS.length} rounds: ${TARGETS.map(targetLabel).join(', ')}`}</EmptyNote>
      </Field>
      <PlayerPicker type="halveit" selected={selected} setSelected={setSelected} navigate={navigate} />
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
