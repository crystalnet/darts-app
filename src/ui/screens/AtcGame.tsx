import { useEffect, useRef, useState } from 'react';
import './atcGame.css';
import { api } from '../../api/client';
import { addAtcDart, deriveAtc, undoAtc } from '../../domain/atc';
import { atcRing, atcToPayload } from '../../domain/game';
import type { AtcGame as AtcGameT, AtcView } from '../../domain/types';
import { clearCurrent, loadCurrent, saveCurrent } from '../../storage/localGame';
import { enqueue, flush } from '../../storage/outbox';
import { BigNumber, DartDots } from '../ds/atoms';
import { DataTable, type Column } from '../ds/components/DataTable';
import Dartboard, { type Highlight } from '../ds/components/dartboard/Dartboard';
import { HitMissPad } from '../ds/components/HitMissPad';
import { RulesSheet } from '../ds/components/RulesSheet';
import { atcRulesSummary, atcRulesText } from '../../domain/rules';
import { ResultPanel } from '../ds/components/ResultPanel';
import { Banner, TopBar } from '../ds/molecules';
import { AppScreen } from '../ds/templates/AppScreen';
import { GameLayout } from '../ds/templates/GameLayout';
import type { Navigate } from '../nav';
import { cachedPlayers } from '../playersCache';
import { rematch, resultHeadline, saveFinished } from '../result';
import { AtcPlayerSheet } from './PlayerSheets';

const targetLabel = (t: number | null) => (t === null ? '✓' : t === 25 ? 'Bull' : String(t));

function initial(): AtcGameT | null {
  const c = loadCurrent();
  return c && c.type === 'atc' ? c.game : null;
}

type Row = { id: string; name: string; target: string; turns: number; darts: number; result: string };

export default function AtcGame({ navigate }: { navigate: Navigate }) {
  const [game, setGame] = useState<AtcGameT | null>(initial);
  const [hitFlash, setHitFlash] = useState(false);
  const [warn, setWarn] = useState(false);
  const [passTo, setPassTo] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null); // player whose detail sheet is open
  const [rulesOpen, setRulesOpen] = useState(false); // How to play sheet
  const leaving = useRef(false); // guards leaving the result against double taps / StrictMode
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const names = useRef(new Map(cachedPlayers().map((p) => [p.id, p.name])));
  const nameOf = (id: string) => names.current.get(id) ?? 'Player';

  useEffect(() => {
    if (!game) navigate({ name: 'home' });
  }, [game, navigate]);

  const view = game ? deriveAtc(game) : null;

  // clear the hit-flash timer on unmount
  useEffect(() => () => clearTimeout(flashTimer.current), []);

  if (!game || !view) return null;

  const apply = (next: AtcGameT, hit?: boolean) => {
    if (detailId || rulesOpen) return; // the sheet is read-only: no input behind it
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
    setWarn(false);
  };

  const home = () => navigate({ name: 'home' });

  // ← keeps the running game for resume (autosaved on every dart).
  // Leaving a finished game saves it; current is kept if storage failed, so a retry works.
  const leaveFinished = (then: () => void) => {
    if (leaving.current) return;
    leaving.current = true;
    if (!saveFinished({ type: 'atc', game })) {
      leaving.current = false;
      setWarn(true);
      return;
    }
    setWarn(false);
    flush(api.putGame).catch(() => {});
    then();
  };

  const playAgain = () =>
    leaveFinished(() => {
      const next = rematch({ type: 'atc', game });
      saveCurrent(next);
      leaving.current = false; // the rematch is a new game with its own result
      if (loadCurrent()?.game.id !== next.game.id) {
        // storage refused the rematch: stay on the saved result instead of playing an unsaved game
        setWarn(true);
        return;
      }
      if (next.type === 'atc') setGame(next.game);
      setPassTo(null);
    });

  const quit = () => {
    // a game without any dart is not worth keeping
    if (game.throws.length > 0 && !enqueue(atcToPayload(game, 'abandoned'))) {
      setWarn(true);
      return;
    }
    clearCurrent();
    flush(api.putGame).catch(() => {});
    home();
  };

  const rows = (v: AtcView, finished: boolean): Row[] =>
    game.playerIds.map((id) => ({
      id,
      name: nameOf(id),
      target: targetLabel(v.target[id]),
      turns: v.turns[id],
      darts: v.dartsUsed[id],
      result: finished && v.winnerIds.includes(id) ? (v.winnerIds.length === 1 ? 'Winner' : 'Tie') : '',
    }));
  const nameCol: Column<Row> = { key: 'name', label: 'Player' };
  const dartsCol: Column<Row> = { key: 'darts', label: 'Darts', align: 'end' };
  const turnsCol: Column<Row> = { key: 'turns', label: 'Turns', align: 'end' };

  const sheet = detailId && (
    <AtcPlayerSheet game={game} id={detailId} name={nameOf(detailId)} onClose={() => setDetailId(null)} />
  );

  if (view.finished) {
    return (
      <AppScreen top={<TopBar title="Around the Clock" onBack={() => leaveFinished(home)} />}>
        {warn && <Banner tone="bust">Could not save game on this device</Banner>}
        <ResultPanel
          headline={resultHeadline(view.winnerIds.map(nameOf))}
          table={
            <DataTable
              columns={[nameCol, turnsCol, dartsCol, { key: 'result', label: 'Result', align: 'end' }]}
              rows={rows(view, true)}
              highlightRow={(r) => view.winnerIds.includes(r.id)}
              rowKey={(r) => r.id}
              onRowClick={(r) => setDetailId(r.id)}
            />
          }
          onPlayAgain={playAgain}
          onHome={() => leaveFinished(home)}
          onUndo={() => apply(undoAtc(game))}
        />
        {sheet}
      </AppScreen>
    );
  }

  const cur = view.currentPlayerId;
  const target = view.target[cur];
  const multi = game.playerIds.length > 1;
  const ring = atcRing(game.settings);
  // Aim at the ring that counts. The bull has no triple: any bull counts in triple mode.
  const aim: Highlight | null =
    target === null
      ? null
      : ring === 'double'
        ? { n: target, ring: 'D' }
        : ring === 'triple' && target !== 25
          ? { n: target, ring: 'T' }
          : { n: target, ring: 'all' };

  const status = warn ? (
    <Banner tone="bust">Could not save game on this device</Banner>
  ) : multi && passTo === cur ? (
    <Banner tone="pass">Pass to {nameOf(cur)}</Banner>
  ) : undefined;

  return (
    <GameLayout
      title="Around the Clock"
      subtitle={atcRulesSummary(game.settings)}
      onInfo={() => setRulesOpen(true)}
      onBack={home}
      onQuit={quit}
      status={status}
      canUndo={game.throws.length > 0}
      onUndo={() => apply(undoAtc(game))}
      input={
        <HitMissPad onHit={() => apply(addAtcDart(game, true), true)} onMiss={() => apply(addAtcDart(game, false))} />
      }
      main={
        <div className="atc-game">
          <div className="atc-game__board">
            <Dartboard size={300} glow highlights={aim ? [aim] : []} />
          </div>
          <div className="atc-game__who">
            <div className="atc-game__name">{nameOf(cur)}</div>
            <div className={`atc-game__target${hitFlash ? ' is-hit' : ''}`} data-testid="atc-target">
              <BigNumber value={targetLabel(target)} size={target === 25 ? 'display' : 'huge'} />
            </div>
            <DartDots thrown={(view.dartNo - 1) as 0 | 1 | 2} />
          </div>
          <div className="atc-game__table">
            <DataTable
              columns={[nameCol, { key: 'target', label: 'Target', align: 'end' }, turnsCol, dartsCol]}
              rows={rows(view, false)}
              highlightRow={(r) => r.id === cur}
              rowKey={(r) => r.id}
              onRowClick={(r) => setDetailId(r.id)}
            />
          </div>
          <RulesSheet open={rulesOpen} text={atcRulesText(game.settings)} onClose={() => setRulesOpen(false)} />
          {sheet}
        </div>
      }
    />
  );
}
