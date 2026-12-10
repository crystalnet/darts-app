import { useEffect, useRef, useState } from 'react';
import './g121Game.css';
import { api } from '../../api/client';
import { suggestCheckout } from '../../domain/checkout';
import { add121Dart, derive121, undo121, type G121Game as Game } from '../../domain/game121';
import { g121ToPayload } from '../../domain/game';
import { g121PlayerDetails } from '../../domain/playerDetail';
import { g121RulesSummary, g121RulesText, g121Title } from '../../domain/rules';
import type { Dart } from '../../domain/types';
import { clearCurrent, loadCurrent, saveCurrent } from '../../storage/localGame';
import { enqueue, flush } from '../../storage/outbox';
import { BigNumber, DartDots } from '../ds/atoms';
import { CheckoutAim } from '../ds/components/CheckoutAim';
import { DartInput } from '../ds/components/DartInput';
import { DataTable } from '../ds/components/DataTable';
import { PlayerStrip } from '../ds/components/PlayerStrip';
import { ResultPanel } from '../ds/components/ResultPanel';
import { RulesSheet } from '../ds/components/RulesSheet';
import { Banner, StatusRow, TopBar } from '../ds/molecules';
import { AppScreen } from '../ds/templates/AppScreen';
import { GameLayout } from '../ds/templates/GameLayout';
import type { Navigate } from '../nav';
import { cachedPlayers } from '../playersCache';
import { rematch, resultHeadline, saveFinished } from '../result';
import { G121PlayerSheet } from './G121Sheet';

export default function G121Game({ navigate }: { navigate: Navigate }) {
  const [game, setGame] = useState<Game | null>(() => {
    const c = loadCurrent();
    return c && c.type === '121' ? c.game : null;
  });
  const [bustFlash, setBustFlash] = useState(false); // the last dart busted
  const [notice, setNotice] = useState<string | null>(null); // round over
  const [detailId, setDetailId] = useState<string | null>(null); // player whose detail sheet is open
  const [rulesOpen, setRulesOpen] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const submitted = useRef(false); // the result is queued exactly once (double taps / StrictMode)

  const names = new Map(cachedPlayers().map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? 'Player';

  const view = game ? derive121(game) : null;

  useEffect(() => {
    if (!game) navigate({ name: 'home' });
  }, [game, navigate]);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!game || !view) return null;
  const details = g121PlayerDetails(game); // one replay for strip, result rows and the sheet
  const multi = game.playerIds.length > 1;
  const limit = game.settings.dartLimit;

  const update = (g: Game) => {
    saveCurrent({ type: '121', game: g });
    setGame(g);
  };

  const clearFlash = () => {
    clearTimeout(timer.current);
    setBustFlash(false);
    setNotice(null);
  };

  const onDart = (d: Dart) => {
    if (view.finished || detailId || rulesOpen) return; // sheets are read-only: no input behind them
    const next = add121Dart(game, d);
    update(next);
    clearFlash();
    const last = next.throws[next.throws.length - 1];
    const nv = derive121(next);
    if (last.isBust) setBustFlash(true);
    // a round ends with a checkout or when every player has used their darts
    if (nv.round !== view.round && !nv.finished) {
      const out = !last.isBust && last.remainingBefore - last.score === 0;
      setNotice(out ? `${nameOf(last.playerId)} checked out ${view.target}` : 'No checkout this round');
    }
    timer.current = setTimeout(clearFlash, 2000);
  };

  const onUndo = () => {
    if (detailId || rulesOpen) return;
    clearFlash();
    setSaveFailed(false);
    update(undo121(game));
  };

  // A finished game stays as `current` until the result is left, so the last dart can still be undone.
  const saveResult = () => {
    if (submitted.current) return false;
    if (!saveFinished({ type: '121', game })) {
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
    const finishedGame = { type: '121', game } as const;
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
    if (game.throws.length > 0 && !enqueue(g121ToPayload(game, 'abandoned'))) {
      setSaveFailed(true); // stay here, game stays running
      return;
    }
    submitted.current = true;
    clearCurrent();
    void flush(api.putGame).catch(() => undefined);
    navigate({ name: 'home' });
  };

  const sheet = detailId && (
    <G121PlayerSheet game={game} id={detailId} name={nameOf(detailId)} onClose={() => setDetailId(null)} />
  );
  const title = g121Title(view.round, multi);

  if (view.finished) {
    const rows = game.playerIds.map((id) => ({
      id,
      name: nameOf(id),
      won: details[id].roundsWon,
      best: details[id].highestCheckout ?? '–',
    }));
    return (
      <AppScreen
        top={
          <>
            <TopBar title={title} onBack={goHome} />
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
                { key: 'won', label: 'Rounds won', align: 'end' },
                { key: 'best', label: 'Best checkout', align: 'end' },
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
  const left = limit === null ? null : limit - view.dartsThisRound[cur];
  const dartsLeft = left === null ? 3 - (view.dartNo - 1) : Math.min(3 - (view.dartNo - 1), left);
  // the aim board only helps on a finish
  const remaining = view.remaining[cur];
  const route = remaining <= 170 ? suggestCheckout(remaining, dartsLeft as 1 | 2 | 3, true) : null;

  // other players in turn order after the current one
  const at = Math.max(0, game.playerIds.indexOf(cur));
  const others = [...game.playerIds.slice(at + 1), ...game.playerIds.slice(0, at)];
  const history = details[cur].rounds.slice(-3).reverse(); // solo: the last finished rounds

  return (
    <GameLayout
      title={title}
      subtitle={g121RulesSummary(game.settings)}
      onInfo={() => setRulesOpen(true)}
      onBack={() => navigate({ name: 'home' })}
      onQuit={quit}
      status={
        (bustFlash || notice || saveFailed) && (
          <StatusRow>
            {bustFlash ? <Banner tone="bust">BUST</Banner> : notice && <Banner tone="pass">{notice}</Banner>}
            {saveFailed && <Banner tone="bust">Could not save game on this device</Banner>}
          </StatusRow>
        )
      }
      main={
        <div className="g121">
          <div className="g121__who">
            <span className="g121__name">{nameOf(cur)}</span>
            <span data-testid="g121-remaining">
              <BigNumber value={remaining} size="huge" />
            </span>
            <span className="g121__info">
              {multi ? `Target ${view.target}` : `Round ${view.round} of ${game.settings.soloRounds} · Target ${view.target}`}
              {left !== null && ` · ${left} ${left === 1 ? 'dart' : 'darts'} left`}
            </span>
            <DartDots thrown={(view.dartNo - 1) as 0 | 1 | 2} />
          </div>
          {route && (
            <div className="g121__aim">
              <CheckoutAim route={route} />
            </div>
          )}
          {multi ? (
            <PlayerStrip
              items={others.map((id, i) => ({
                id,
                name: nameOf(id),
                value: view.remaining[id],
                sub: `Won ${view.roundsWon[id]}`,
                next: i === 0,
              }))}
              onSelect={setDetailId}
            />
          ) : (
            <DataTable
              compact
              rows={history}
              rowKey={(r) => String(r.round)}
              onRowClick={() => setDetailId(cur)}
              columns={[
                { key: 'round', label: 'Round' },
                { key: 'target', label: 'Target', align: 'end' },
                { key: 'darts', label: 'Darts', align: 'end' },
                { key: 'won', label: 'Result', align: 'end', render: (r) => (r.won ? 'Checked out' : 'No checkout') },
              ]}
            />
          )}
          {sheet}
          <RulesSheet
            open={rulesOpen}
            text={g121RulesText(game.settings, game.playerIds.length)}
            onClose={() => setRulesOpen(false)}
          />
        </div>
      }
      input={<DartInput onDart={onDart} compact={game.playerIds.length > 4} />}
      onUndo={onUndo}
      canUndo={game.throws.length > 0}
    />
  );
}
