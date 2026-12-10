import { useState } from 'react';
import { api } from '../../api/client';
import { loadCurrent, saveCurrent } from '../../storage/localGame';
import { flush } from '../../storage/outbox';
import { recordGameStart } from '../../storage/recentPlayers';
import { finishCurrent } from '../finishCurrent';
import type { X01Game } from '../../domain/types';
import PlayerPicker, { initialSelection } from '../components/PlayerPicker';
import { TextInput } from '../ds/atoms';
import { Banner, Field, Segmented, SettingRow } from '../ds/molecules';
import { ConfirmSheet } from '../ds/components/ConfirmSheet';
import { SetupLayout } from '../ds/templates/SetupLayout';
import type { Navigate } from '../nav';

type Start = 301 | 501 | 701 | 'custom';
const STARTS: { value: Start; label: string }[] = [
  { value: 301, label: '301' },
  { value: 501, label: '501' },
  { value: 701, label: '701' },
  { value: 'custom', label: 'Custom' },
];
const LEGS = [1, 3, 5, 7].map((n) => ({ value: n, label: String(n) }));

export default function X01Setup({ navigate }: { navigate: Navigate }) {
  const [selected, setSelected] = useState<string[]>(() => initialSelection('x01'));
  const [start, setStart] = useState<Start>(501);
  const [custom, setCustom] = useState('');
  const [doubleOut, setDoubleOut] = useState(true);
  const [doubleIn, setDoubleIn] = useState(false);
  const [legsToWin, setLegsToWin] = useState(1);
  const [saveFailed, setSaveFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const customNum = Number(custom);
  const customValid = /^\d+$/.test(custom) && customNum >= 2 && customNum <= 1001;
  const startValue = start === 'custom' ? customNum : start;
  const canStart = selected.length >= 1 && (start !== 'custom' || customValid);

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

  return (
    <SetupLayout
      title="X01 setup"
      gameKey="x01"
      onBack={() => navigate({ name: 'home' })}
      startLabel="Start game"
      onStart={begin}
      startDisabled={!canStart}
    >
      <Field label="Start score">
        <Segmented label="Start score" options={STARTS} value={start} onChange={setStart} />
      </Field>
      {start === 'custom' && (
        <TextInput
          kind="text"
          label="Custom start score"
          inputMode="numeric"
          placeholder="2 - 1001"
          value={custom}
          onChange={setCustom}
        />
      )}
      <SettingRow label="Double out" checked={doubleOut} onChange={setDoubleOut} />
      <SettingRow label="Double in" checked={doubleIn} onChange={setDoubleIn} />
      <Field label="Legs to win">
        <Segmented label="Legs to win" options={LEGS} value={legsToWin} onChange={setLegsToWin} />
      </Field>

      <PlayerPicker type="x01" selected={selected} setSelected={setSelected} navigate={navigate} />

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
