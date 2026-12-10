import { useEffect, useRef, useState } from 'react';
import './shanghaiGame.css';
import { api } from '../../api/client';
import { shanghaiToPayload } from '../../domain/game';
import { shanghaiRulesSummary, shanghaiRulesText, shanghaiTitle } from '../../domain/rules';
import { addShanghaiDart, deriveShanghai, undoShanghai, type ShanghaiGame as ShanghaiGameT } from '../../domain/shanghai';
import type { Multiplier } from '../../domain/types';
import { clearCurrent, loadCurrent, saveCurrent } from '../../storage/localGame';
import { enqueue, flush } from '../../storage/outbox';
import { BigNumber, DartDots } from '../ds/atoms';
import { DataTable } from '../ds/components/DataTable';
import Dartboard from '../ds/components/dartboard/Dartboard';
import { PlayerStrip } from '../ds/components/PlayerStrip';
import { ResultPanel } from '../ds/components/ResultPanel';
import { RulesSheet } from '../ds/components/RulesSheet';
import { ShanghaiPad } from '../ds/components/ShanghaiPad';
import { Banner, TopBar } from '../ds/molecules';
import { AppScreen } from '../ds/templates/AppScreen';
import { GameLayout } from '../ds/templates/GameLayout';
import type { Navigate } from '../nav';
import { cachedPlayers } from '../playersCache';
import { rematch, resultHeadline, saveFinished } from '../result';
import { ShanghaiPlayerSheet } from './PlayerSheets';

function initial(): ShanghaiGameT | null {
  const c = loadCurrent();
  return c && c.type === 'shanghai' ? c.game : null;
}

export default function ShanghaiGame({ navigate }: { navigate: Navigate }) {
  const [game, setGame] = useState<ShanghaiGameT | null>(initial);
  const [warn, setWarn] = useState(false);
  const [passTo, setPassTo] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null); // player whose detail sheet is open
  const [rulesOpen, setRulesOpen] = useState(false); // How to play sheet
  const leaving = useRef(false); // guards leaving the result against double taps / StrictMode
  const names = useRef(new Map(cachedPlayers().map((p) => [p.id, p.name])));
  const nameOf = (id: string) => names.current.get(id) ?? 'Player';

  useEffect(() => {
    if (!game) navigate({ name: 'home' });
  }, [game, navigate]);

  if (!game) return null;
  const view = deriveShanghai(game);

  const apply = (next: ShanghaiGameT) => {
    if (detailId || rulesOpen) return; // the sheet is read-only: no input behind it
    const after = deriveShanghai(next);
    saveCurrent({ type: 'shanghai', game: next });
    setGame(next);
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
    if (!saveFinished({ type: 'shanghai', game })) {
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
      const next = rematch({ type: 'shanghai', game });
      saveCurrent(next);
      leaving.current = false; // the rematch is a new game with its own result
      if (loadCurrent()?.game.id !== next.game.id) {
        // storage refused the rematch: stay on the saved result instead of playing an unsaved game
        setWarn(true);
        return;
      }
      if (next.type === 'shanghai') setGame(next.game);
      setPassTo(null);
    });

  const quit = () => {
    // a game without any dart is not worth keeping
    if (game.throws.length > 0 && !enqueue(shanghaiToPayload(game, 'abandoned'))) {
      setWarn(true);
      return;
    }
    clearCurrent();
    flush(api.putGame).catch(() => {});
    home();
  };

  const sheet = detailId && (
    <ShanghaiPlayerSheet game={game} id={detailId} name={nameOf(detailId)} onClose={() => setDetailId(null)} />
  );

  if (view.finished) {
    const rows = game.playerIds.map((id) => ({
      id,
      name: nameOf(id),
      total: view.totals[id],
      result: view.winnerIds.includes(id) ? (view.winnerIds.length === 1 ? 'Winner' : 'Tie') : '',
    }));
    return (
      <AppScreen top={<TopBar title="Shanghai" onBack={() => leaveFinished(home)} />}>
        {warn && <Banner tone="bust">Could not save game on this device</Banner>}
        {view.shanghaiBy && <Banner tone="pass">Shanghai!</Banner>}
        <ResultPanel
          headline={resultHeadline(view.winnerIds.map(nameOf))}
          table={
            <DataTable
              columns={[
                { key: 'name', label: 'Player' },
                { key: 'total', label: 'Total', align: 'end' },
                { key: 'result', label: 'Result', align: 'end' },
              ]}
              rows={rows}
              highlightRow={(r) => view.winnerIds.includes(r.id)}
              rowKey={(r) => r.id}
              onRowClick={(r) => setDetailId(r.id)}
            />
          }
          onPlayAgain={playAgain}
          onHome={() => leaveFinished(home)}
          onUndo={() => apply(undoShanghai(game))}
        />
        {sheet}
      </AppScreen>
    );
  }

  const cur = view.currentPlayerId;
  const multi = game.playerIds.length > 1;
  const nextId = multi ? game.playerIds[(game.playerIds.indexOf(cur) + 1) % game.playerIds.length] : null;

  const status = warn ? (
    <Banner tone="bust">Could not save game on this device</Banner>
  ) : multi && passTo === cur ? (
    <Banner tone="pass">Pass to {nameOf(cur)}</Banner>
  ) : undefined;

  return (
    <GameLayout
      title={shanghaiTitle(view.round)}
      subtitle={shanghaiRulesSummary(game.settings)}
      onInfo={() => setRulesOpen(true)}
      onBack={home}
      onQuit={quit}
      status={status}
      canUndo={game.throws.length > 0}
      onUndo={() => apply(undoShanghai(game))}
      input={<ShanghaiPad number={view.round} onDart={(m: Multiplier) => apply(addShanghaiDart(game, m))} />}
      main={
        <div className="shanghai-game">
          <div className="shanghai-game__board">
            <Dartboard size={300} glow highlights={[{ n: view.round, ring: 'all' }]} />
          </div>
          <div className="shanghai-game__who">
            <div className="shanghai-game__name">{nameOf(cur)}</div>
            <BigNumber value={view.round} size="huge" />
            <DartDots thrown={(view.dartNo - 1) as 0 | 1 | 2} />
          </div>
          <div className="shanghai-game__strip">
            <PlayerStrip
              items={game.playerIds.map((id) => ({
                id,
                name: nameOf(id),
                value: view.totals[id],
                current: id === cur,
                next: id === nextId,
              }))}
              onSelect={setDetailId}
            />
          </div>
          <RulesSheet open={rulesOpen} text={shanghaiRulesText(game.settings)} onClose={() => setRulesOpen(false)} />
          {sheet}
        </div>
      }
    />
  );
}
