import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';
import { suggestCheckout } from '../../domain/checkout';
import { x01ToPayload } from '../../domain/game';
import { addX01Dart, deriveX01, undoX01 } from '../../domain/x01';
import type { Dart, X01Game as Game } from '../../domain/types';
import { clearCurrent, loadCurrent, saveCurrent } from '../../storage/localGame';
import { enqueue, flush } from '../../storage/outbox';
import { cachedPlayers } from '../playersCache';
import type { Navigate } from '../nav';
import { rematch, resultHeadline, saveFinished } from '../result';
import { Badge } from '../ds/atoms';
import { Banner } from '../ds/molecules';
import { CheckoutAim } from '../ds/components/CheckoutAim';
import { DartInput } from '../ds/components/DartInput';
import { DataTable } from '../ds/components/DataTable';
import { ResultPanel } from '../ds/components/ResultPanel';
import { Scoreboard } from '../ds/components/Scoreboard';
import { AppScreen } from '../ds/templates/AppScreen';
import { GameLayout } from '../ds/templates/GameLayout';

/** Per-player stats of this game; darts in a bust turn score 0. */
function gameAverages(g: Game) {
  const bustTurns = new Set(g.throws.filter((t) => t.isBust).map((t) => `${t.leg}:${t.playerId}:${t.turn}`));
  return g.playerIds.map((id) => {
    const mine = g.throws.filter((t) => t.playerId === id);
    const points = mine.reduce((s, t) => (bustTurns.has(`${t.leg}:${id}:${t.turn}`) ? s : s + t.score), 0);
    return { id, darts: mine.length, avg: mine.length ? (points / mine.length) * 3 : 0 };
  });
}

export default function X01Game({ navigate }: { navigate: Navigate }) {
  const [game, setGame] = useState<Game | null>(() => {
    const c = loadCurrent();
    return c && c.type === 'x01' ? c.game : null;
  });
  const [bustId, setBustId] = useState<string | null>(null); // player who just busted
  const [notice, setNotice] = useState<string | null>(null); // last visit total / leg won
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
    if (finished) return;
    const next = addX01Dart(game, d);
    update(next);
    clearFlash();
    const last = next.throws[next.throws.length - 1];
    const nv = deriveX01(next);
    if (last.isBust) setBustId(last.playerId);
    // a turn ends on bust, third dart or a won leg: show what it scored
    if (last.isBust || last.dartNo === 3 || nv.leg !== view.leg) {
      const total = last.isBust
        ? 0
        : next.throws
            .filter((t) => t.leg === last.leg && t.playerId === last.playerId && t.turn === last.turn)
            .reduce((sum, t) => sum + t.score, 0);
      setNotice(nv.leg !== view.leg ? `Leg to ${nameOf(last.playerId)}` : `${nameOf(last.playerId)}: ${total}`);
    }
    bustTimer.current = setTimeout(() => {
      setBustId(null);
      setNotice(null);
    }, 2000);
  };

  const onUndo = () => {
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
    void flush(api.putGame).catch(() => undefined);
    return true;
  };

  const goHome = () => {
    if (saveResult()) navigate({ name: 'home' });
  };

  const playAgain = () => {
    const c = { type: 'x01', game } as const;
    if (!saveResult()) return;
    const next = rematch(c);
    if (next.type !== 'x01') return;
    saveCurrent(next);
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
    const rows = gameAverages(game).map((s) => ({ ...s, name: nameOf(s.id), legs: view.legsWon[s.id] }));
    return (
      <AppScreen top={saveFailed && <Banner tone="bust">Could not save game on this device</Banner>}>
        <ResultPanel
          headline={resultHeadline([nameOf(view.winnerId ?? '')])}
          table={
            <DataTable
              rows={rows}
              rowKey={(r) => r.id}
              highlightRow={(r) => r.id === view.winnerId}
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
      </AppScreen>
    );
  }

  const remaining = view.remaining[view.currentPlayerId];
  const { doubleIn, doubleOut, start } = game.settings;
  const notIn = doubleIn && remaining === start;
  // the aim board only helps on a finish
  const route =
    remaining <= 170 && !notIn ? suggestCheckout(remaining, (4 - view.dartNo) as 1 | 2 | 3, doubleOut) : null;
  const players = game.playerIds.length;

  return (
    <GameLayout
      title={`${start} · Leg ${view.leg}`}
      onBack={() => navigate({ name: 'home' })}
      onQuit={quit}
      status={
        <div className="x01-status">
          {doubleIn && <Badge>DI</Badge>}
          {doubleOut && <Badge>DO</Badge>}
          {bustId ? <Banner tone="bust">BUST</Banner> : notice && <Banner tone="pass">{notice}</Banner>}
          {saveFailed && <Banner tone="bust">Could not save game on this device</Banner>}
        </div>
      }
      main={
        <div className="x01-main">
          <Scoreboard game={game} view={view} nameOf={nameOf} bustPlayerId={bustId} />
          {/* shrink the board first when 4-6 players leave little room */}
          {route && <CheckoutAim route={route} size={players <= 3 ? 130 : players <= 5 ? 104 : 88} />}
        </div>
      }
      input={<DartInput onDart={onDart} compact={players >= 6} />}
      onUndo={onUndo}
      canUndo={game.throws.length > 0}
    />
  );
}
