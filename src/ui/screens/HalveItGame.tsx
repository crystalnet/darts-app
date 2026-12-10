import { useEffect, useRef, useState } from 'react';
import './halveItGame.css';
import { api } from '../../api/client';
import { halveItToPayload } from '../../domain/game';
import { addHalveItDart, deriveHalveIt, targetLabel, undoHalveIt, type HalveItGame as Game, type HalveItTarget } from '../../domain/halveIt';
import { halveItPlayerDetail } from '../../domain/playerDetail';
import { halveItRulesSummary, halveItRulesText, halveItTitle } from '../../domain/rules';
import type { Dart } from '../../domain/types';
import { clearCurrent, loadCurrent, saveCurrent } from '../../storage/localGame';
import { enqueue, flush } from '../../storage/outbox';
import { BigNumber, Button, DartDots } from '../ds/atoms';
import { DartInput } from '../ds/components/DartInput';
import { DataTable } from '../ds/components/DataTable';
import Dartboard, { type Highlight } from '../ds/components/dartboard/Dartboard';
import { PlayerStatsSheet } from '../ds/components/PlayerStatsSheet';
import { PlayerStrip } from '../ds/components/PlayerStrip';
import { ResultPanel } from '../ds/components/ResultPanel';
import { RulesSheet } from '../ds/components/RulesSheet';
import { Banner, StatusRow, TopBar } from '../ds/molecules';
import { AppScreen } from '../ds/templates/AppScreen';
import { GameLayout } from '../ds/templates/GameLayout';
import type { Navigate } from '../nav';
import { cachedPlayers } from '../playersCache';
import { rematch, resultHeadline, saveFinished } from '../result';

const NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);

/** The part of the board the round's target covers: one number, every double or triple, or the bull. */
function highlightsFor(t: HalveItTarget): Highlight[] {
  switch (t.kind) {
    case 'number':
      return [{ n: t.n, ring: 'all' }];
    case 'bull':
      return [{ n: 25, ring: 'all' }];
    case 'double':
      return [...NUMBERS.map((n) => ({ n, ring: 'D' as const })), { n: 25, ring: 'D' as const }];
    case 'triple':
      return NUMBERS.map((n) => ({ n, ring: 'T' as const }));
  }
}

/** Details of one Halve-It player, read-only. Used from the strip and the result table. */
function HalveItPlayerSheet({ game, id, name, onClose }: { game: Game; id: string; name: string; onClose: () => void }) {
  const d = halveItPlayerDetail(game, id);
  return (
    <PlayerStatsSheet
      open
      onClose={onClose}
      name={name}
      facts={[
        { label: 'Total', value: d.total },
        { label: 'Halved', value: d.halvedCount },
      ]}
      listTitle="Rounds"
      empty="No rounds yet"
      rows={d.turns.map((t) => ({
        key: String(t.round),
        label: t.label,
        chips: t.darts,
        value: t.halved ? 'Halved' : `+${t.points}`,
        aside: t.total,
      }))}
    />
  );
}

export default function HalveItGame({ navigate }: { navigate: Navigate }) {
  const [game, setGame] = useState<Game | null>(() => {
    const c = loadCurrent();
    return c && c.type === 'halveit' ? c.game : null;
  });
  const [halvedId, setHalvedId] = useState<string | null>(null); // player whose turn just halved
  const [detailId, setDetailId] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const halvedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const submitted = useRef(false); // the result is queued exactly once (double taps / StrictMode)

  const names = new Map(cachedPlayers().map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? 'Player';

  const view = game ? deriveHalveIt(game) : null;

  useEffect(() => {
    if (!game) navigate({ name: 'home' });
  }, [game, navigate]);
  useEffect(() => () => clearTimeout(halvedTimer.current), []);

  if (!game || !view) return null;

  const update = (g: Game) => {
    saveCurrent({ type: 'halveit', game: g });
    setGame(g);
  };
  const clearFlash = () => {
    clearTimeout(halvedTimer.current);
    setHalvedId(null);
  };

  const onDart = (d: Dart) => {
    if (view.finished || detailId || rulesOpen) return; // the sheet is read-only: no input behind it
    const next = addHalveItDart(game, d);
    update(next);
    clearFlash();
    const nv = deriveHalveIt(next);
    const who = next.throws[next.throws.length - 1].playerId;
    // a halved turn is complete, so the turn has just passed on (or the game ended)
    if (nv.lastTurnHalved === who && (nv.dartNo === 1 || nv.finished)) {
      setHalvedId(who);
      halvedTimer.current = setTimeout(() => setHalvedId(null), 2000);
    }
  };

  const onUndo = () => {
    if (detailId || rulesOpen) return;
    clearFlash();
    setSaveFailed(false);
    update(undoHalveIt(game));
  };

  // A finished game stays as `current` until the result is left, so the last dart can still be undone.
  const saveResult = () => {
    if (submitted.current) return false;
    if (!saveFinished({ type: 'halveit', game })) {
      setSaveFailed(true);
      return false;
    }
    submitted.current = true;
    setSaveFailed(false);
    void flush(api.putGame).catch(() => undefined);
    return true;
  };

  const goHome = () => {
    if (saveResult()) navigate({ name: 'home' });
  };

  const playAgain = () => {
    const finishedGame = { type: 'halveit', game } as const;
    if (!saveResult()) return;
    const next = rematch(finishedGame);
    saveCurrent(next);
    if (loadCurrent()?.game.id !== next.game.id) {
      // storage refused the rematch: stay on the saved result instead of playing an unsaved game
      submitted.current = false;
      setSaveFailed(true);
      return;
    }
    submitted.current = false;
    clearFlash();
    setGame(next.game);
  };

  const quit = () => {
    // a game without any dart is not worth keeping
    if (game.throws.length > 0 && !enqueue(halveItToPayload(game, 'abandoned'))) {
      setSaveFailed(true); // stay here, game stays running
      return;
    }
    submitted.current = true;
    clearCurrent();
    void flush(api.putGame).catch(() => undefined);
    navigate({ name: 'home' });
  };

  const sheet = detailId && (
    <HalveItPlayerSheet game={game} id={detailId} name={nameOf(detailId)} onClose={() => setDetailId(null)} />
  );

  if (view.finished) {
    const rows = game.playerIds.map((id) => ({
      id,
      name: nameOf(id),
      total: view.totals[id],
      halved: halveItPlayerDetail(game, id).halvedCount,
    }));
    return (
      <AppScreen
        top={
          <>
            <TopBar title="Halve-It" onBack={goHome} />
            {saveFailed && <Banner tone="bust">Could not save game on this device</Banner>}
          </>
        }
      >
        <ResultPanel
          headline={resultHeadline(view.winnerIds.map(nameOf))}
          table={
            <DataTable
              rows={rows}
              rowKey={(r) => r.id}
              highlightRow={(r) => view.winnerIds.includes(r.id)}
              onRowClick={(r) => setDetailId(r.id)}
              columns={[
                { key: 'name', label: 'Player' },
                { key: 'total', label: 'Total', align: 'end' },
                { key: 'halved', label: 'Halved', align: 'end' },
              ]}
            />
          }
          onPlayAgain={playAgain}
          onHome={goHome}
          onUndo={onUndo}
        />
        {sheet}
      </AppScreen>
    );
  }

  const cur = view.currentPlayerId;
  // others in turn order after the current player (first = next)
  const ids = game.playerIds;
  const at = Math.max(0, ids.indexOf(cur));
  const others = [...ids.slice(at + 1), ...ids.slice(0, at)];
  const label = targetLabel(view.target);

  return (
    <GameLayout
      title={halveItTitle(view.round)}
      subtitle={halveItRulesSummary(game.settings)}
      onInfo={() => setRulesOpen(true)}
      onBack={() => navigate({ name: 'home' })}
      onQuit={quit}
      status={
        (halvedId || saveFailed) && (
          <StatusRow>
            {halvedId && <Banner tone="bust">Halved</Banner>}
            {saveFailed && <Banner tone="bust">Could not save game on this device</Banner>}
          </StatusRow>
        )
      }
      main={
        <div className="halveit-game">
          <div className="halveit-game__board">
            <Dartboard size={300} glow highlights={highlightsFor(view.target)} />
          </div>
          <div className="halveit-game__who">
            <div className="halveit-game__name">{nameOf(cur)}</div>
            <div data-testid="halveit-target">
              <BigNumber value={label} size={view.target.kind === 'number' ? 'huge' : 'display'} />
            </div>
            <Button variant="text" onClick={() => setDetailId(cur)}>
              Total {view.totals[cur]}
            </Button>
            <DartDots thrown={(view.dartNo - 1) as 0 | 1 | 2} />
          </div>
          {others.length > 0 && (
            <div className="halveit-game__strip">
              <PlayerStrip
                items={others.map((id, i) => ({
                  id,
                  name: nameOf(id),
                  value: view.totals[id],
                  next: i === 0,
                  flash: id === halvedId,
                }))}
                onSelect={setDetailId}
              />
            </div>
          )}
          <RulesSheet open={rulesOpen} text={halveItRulesText(game.settings)} onClose={() => setRulesOpen(false)} />
          {sheet}
        </div>
      }
      input={<DartInput onDart={onDart} />}
      onUndo={onUndo}
      canUndo={game.throws.length > 0}
    />
  );
}
