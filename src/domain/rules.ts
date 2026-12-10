import type { G121Settings } from './game121';
import type { AtcSettings, X01Settings } from './types';

/**
 * Rules text generated from a game's settings, shown in the game title (summary) and the
 * "How to play" sheet (text). Pure functions; a new game type adds its own pair.
 */

/** Line 1 of the game title: `301`, with `· Leg 2` only when several legs are played. */
export function x01Title(s: X01Settings, leg: number): string {
  return s.legsToWin > 1 ? `${s.start} · Leg ${leg}` : String(s.start);
}

/** Line 2 of the game title: how the game is finished, e.g. `Double in · Double out` or `Straight out`. */
export function x01RulesSummary(s: X01Settings): string {
  const parts = [s.doubleIn && 'Double in', s.doubleOut && 'Double out'].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Straight out';
}

export function x01RulesText(s: X01Settings): string {
  return [
    `Start at ${s.start}.`,
    'Each turn throw 3 darts and subtract the score.',
    s.doubleIn && 'Your score only counts once you have hit a double.',
    s.doubleOut
      ? 'Finish exactly on 0 with a double. Going below 0, to 1, or to 0 without a double is a bust: the turn scores nothing.'
      : 'Finish exactly on 0. Going below 0 is a bust: the turn scores nothing.',
    s.legsToWin > 1 ? `The first to win ${s.legsToWin} legs wins.` : 'The first to finish wins.',
  ]
    .filter(Boolean)
    .join(' ');
}

export function shanghaiTitle(round: number): string {
  return `Shanghai · Round ${round}`;
}

export function shanghaiRulesSummary(s: { rounds: number }): string {
  return `${s.rounds} rounds`;
}

export function shanghaiRulesText(s: { rounds: number }): string {
  return (
    `Play ${s.rounds} rounds. In round N only the number N scores: a single, double or triple counts once, twice or three times N. ` +
    'A single, a double and a triple of the number in one turn is a Shanghai and wins at once. Otherwise the highest total wins.'
  );
}

const RING_NAME = { double: 'Doubles', triple: 'Triples' } as const;

/** Line 2 of the ATC title, e.g. `1 to 20, bull · Triples`. */
export function atcRulesSummary(s: AtcSettings): string {
  const base = `1 to 20${s.bullFinish ? ', bull' : ''}`;
  return s.ring && s.ring !== 'any' ? `${base} · ${RING_NAME[s.ring]}` : base;
}

export function atcRulesText(s: AtcSettings): string {
  const ring = s.ring ?? 'any';
  const hit =
    ring === 'any'
      ? 'a hit, single, double or triple, moves you on.'
      : `only a hit in the ${ring} ring moves you on.`;
  const bull =
    !s.bullFinish || ring === 'any'
      ? null
      : ring === 'double'
        ? 'The bull needs the inner bull (the double bull).'
        : 'The bull has no triple, so any bull hit, single or double, counts.';
  return [
    `Hit the numbers 1 to 20 in order${s.bullFinish ? ', then the bull' : ''}.`,
    `Each turn throw 3 darts at your current number; ${hit}`,
    bull,
    'The game ends when everyone has had as many turns as the first to finish; the fewest darts wins.',
  ]
    .filter(Boolean)
    .join(' ');
}

import type { HalveItSettings, HalveItTarget } from './halveIt';

/** Halve-It title: carries the round number. */
export function halveItTitle(round: number): string {
  return `Halve-It · Round ${round}`;
}

const spokenTarget = (t: HalveItTarget): string =>
  t.kind === 'number' ? String(t.n) : t.kind === 'bull' ? 'the bull' : `any ${t.kind}`;

/** Title line 2: the number of rounds; the targets themselves are in the rules text and the big label. */
export function halveItRulesSummary(s: HalveItSettings): string {
  const n = s.targets.length;
  return `${n} ${n === 1 ? 'round' : 'rounds'}`;
}

const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

export function halveItRulesText(s: HalveItSettings): string {
  const n = s.targets.length;
  return [
    `${WORDS[n] ?? n} rounds, one target each: ${s.targets.map(spokenTarget).join(', ')}.`,
    'Each turn throw 3 darts at the round target.',
    'Darts on the target add their score to your total.',
    'If none of your 3 darts hit it, your total is halved, rounded down.',
    'After the last round the highest total wins.',
  ].join(' ');
}

// ---- 121 ----

/** Title: `121`, with the round only when several players share it (solo shows its progress in the game). */
export function g121Title(round: number, multi: boolean): string {
  return multi ? `121 · Round ${round}` : '121';
}

export function g121RulesSummary(s: G121Settings): string {
  return `${s.dartLimit === null ? 'No dart limit' : `${s.dartLimit} darts`} · Double out`;
}

export function g121RulesText(s: G121Settings, players: number): string {
  return [
    'Start at 121 and check out with a double.',
    s.dartLimit === null
      ? 'There is no dart limit; a round ends with a checkout.'
      : `Each player has ${s.dartLimit} darts per round; the round ends when someone checks out or everyone has used their darts.`,
    'Going below 0, to 1, or to 0 without a double is a bust: the turn ends and your score goes back to where the turn started.',
    'A checkout raises the next target by 1; otherwise it drops by 1, never below 121.',
    players > 1 ? `The first to win ${s.roundsToWin} rounds wins.` : `Play ${s.soloRounds} rounds.`,
  ].join(' ');
}
