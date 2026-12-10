import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';
import { suggestCheckout } from '../../domain/checkout';
import { x01ToPayload } from '../../domain/game';
import { x01PlayerDetails } from '../../domain/playerDetail';
import { addX01Dart, deriveX01, undoX01 } from '../../domain/x01';
import type { Dart, X01Game as Game } from '../../domain/types';
import { clearCurrent, loadCurrent, saveCurrent } from '../../storage/localGame';
import { enqueue, flush } from '../../storage/outbox';
import { cachedPlayers } from '../playersCache';
import type { Navigate } from '../nav';
import { rematch, resultHeadline, saveFinished } from '../result';
import { Banner, Stack, StatusRow, TopBar } from '../ds/molecules';
import { CheckoutAim } from '../ds/components/CheckoutAim';
import { DartInput } from '../ds/components/DartInput';
import { DataTable } from '../ds/components/DataTable';
import { ResultPanel } from '../ds/components/ResultPanel';
import { Scoreboard } from '../ds/components/Scoreboard';
import { AppScreen } from '../ds/templates/AppScreen';
import { RulesSheet } from '../ds/components/RulesSheet';
import { x01RulesSummary, x01RulesText, x01Title } from '../../domain/rules';
import { GameLayout } from '../ds/templates/GameLayout';
import { X01PlayerSheet } from './PlayerSheets';

export default function X01Game({ navigate }: { navigate: Navigate }) {
  const [game, setGame] = useState<Game | null>(() => {
    const c = loadCurrent();
    return c && c.type === 'x01' ? c.game : null;
  });
  const [bustId, setBustId] = useState<string | null>(null); // player who just busted
  const [notice, setNotice] = useState<string | null>(null); // leg won
  const [detailId, setDetailId] = useState<string | null>(null); // player whose detail sheet is open
  const [rulesOpen, setRulesOpen] = useState(false); // How to play sheet
  const [saveFailed, setSaveFailed] = useState(false);
  const bustTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const submitted = useRef(false); // the result is queued exactly once (double taps / StrictMode)

  const names = new Map(cachedPlayers().map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? 'Player';

  const view = game ? deriveX01(game) : null;
  const finished = view?.finished ?? false;

  useEffect(() => {
    if (!game) navigate({ name: 'home' });
  }, [game, navigate]);

  useEffect(() => () => clearTimeout(bustTimer.current), []);

  if (!game || !view) return null;
  const details = x01PlayerDetails(game); // one replay for cards, result rows and the sheet

  const update = (g: Game) => {
    saveCurrent({ type: 'x01', game: g });
    setGame(g);
  };

  const clearFlash = () => {
    clearTimeout(bustTimer.current);
    setBustId(null);
    setNotice(null);
  };

  const onDart = (d: Dart) => {
    if (finished || detailId || rulesOpen) return; // the sheet is read-only: no input behind it
    const next = addX01Dart(game, d);
    update(next);
    clearFlash();
    const last = next.throws[next.throws.length - 1];
    const nv = deriveX01(next);
    if (last.isBust) setBustId(last.playerId);
    // only a won leg gets a message; a bust shows BUST. Turn totals live in the player sheet.
    if (nv.leg !== view.leg) setNotice(`Leg to ${nameOf(last.playerId)}`);
    bustTimer.current = setTimeout(() => {
      setBustId(null);
      setNotice(null);
    }, 2000);
  };

  const onUndo = () => {
    if (detailId || rulesOpen) return;
    clearFlash();
    setSaveFailed(false);
    update(undoX01(game));
  };

  // A finished game stays as `current` until the result is left, so the checkout dart can still be undone.
  // Queues it once; false (and a warning) when storage failed, the game then stays for a retry.
  const saveResult = () => {
    if (submitted.current) return false;
    if (!saveFinished({ type: 'x01', game })) {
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
    const finishedGame = { type: 'x01', game } as const;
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
    if (game.throws.length > 0 && !enqueue(x01ToPayload(game, 'abandoned', null))) {
      setSaveFailed(true); // stay here, game stays running
      return;
    }
    submitted.current = true;
    clearCurrent();
    void flush(api.putGame).catch(() => undefined);
    navigate({ name: 'home' });
  };

  if (finished) {
    const rows = game.playerIds.map((id) => {
      const d = details[id];
      return { id, name: nameOf(id), legs: d.legsWon, darts: d.dartsThrown, avg: d.threeDartAvg };
    });
    return (
      <AppScreen
        top={
          <>
            <TopBar title={x01Title(game.settings, view.leg)} onBack={goHome} />
            {saveFailed && <Banner tone="bust">Could not save game on this device</Banner>}
          </>
        }
      >
        <ResultPanel
          headline={resultHeadline([nameOf(view.winnerId ?? '')])}
          table={
            <DataTable
              rows={rows}
              rowKey={(r) => r.id}
              highlightRow={(r) => r.id === view.winnerId}
              onRowClick={(r) => setDetailId(r.id)}
              columns={[
                { key: 'name', label: 'Player' },
                { key: 'legs', label: 'Legs', align: 'end' },
                { key: 'darts', label: 'Darts', align: 'end' },
                { key: 'avg', label: 'Avg', align: 'end', render: (r) => r.avg.toFixed(1) },
              ]}
            />
          }
          onPlayAgain={playAgain}
          onHome={goHome}
          onUndo={onUndo}
        />
        {detailId && <X01PlayerSheet game={game} id={detailId} name={nameOf(detailId)} onClose={() => setDetailId(null)} />}
      </AppScreen>
    );
  }

  const remaining = view.remaining[view.currentPlayerId];
  const { doubleIn, doubleOut, start } = game.settings;
  const notIn = doubleIn && remaining === start;
  // the aim board only helps on a finish
  const route =
    remaining <= 170 && !notIn ? suggestCheckout(remaining, (4 - view.dartNo) as 1 | 2 | 3, doubleOut) : null;

  return (
    <GameLayout
      title={x01Title(game.settings, view.leg)}
      subtitle={x01RulesSummary(game.settings)}
      onInfo={() => setRulesOpen(true)}
      onBack={() => navigate({ name: 'home' })}
      onQuit={quit}
      // the status row exists only while there is a message (bust, leg won, save failed)
      status={
        (bustId || notice || saveFailed) && (
          <StatusRow>
            {bustId ? <Banner tone="bust">BUST</Banner> : notice && <Banner tone="pass">{notice}</Banner>}
            {saveFailed && <Banner tone="bust">Could not save game on this device</Banner>}
          </StatusRow>
        )
      }
      main={
        <Stack>
          <Scoreboard
            game={game}
            view={view}
            nameOf={nameOf}
            bustPlayerId={bustId}
            avg={Object.fromEntries(game.playerIds.map((id) => [id, details[id].dartsThrown ? details[id].threeDartAvg : null]))}
            onSelect={setDetailId}
          />
          {route && <CheckoutAim route={route} />}
          {detailId && <X01PlayerSheet game={game} id={detailId} name={nameOf(detailId)} onClose={() => setDetailId(null)} />}
          <RulesSheet open={rulesOpen} text={x01RulesText(game.settings)} onClose={() => setRulesOpen(false)} />
        </Stack>
      }
      input={<DartInput onDart={onDart} />}
      onUndo={onUndo}
      canUndo={game.throws.length > 0}
    />
  );
}
