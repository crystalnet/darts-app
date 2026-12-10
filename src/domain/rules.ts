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

export function atcRulesSummary(s: AtcSettings): string {
  return `1 to 20${s.bullFinish ? ', bull' : ''}`;
}

export function atcRulesText(s: AtcSettings): string {
  return [
    `Hit the numbers 1 to 20 in order${s.bullFinish ? ', then the bull' : ''}.`,
    'Each turn throw 3 darts at your current number; a hit, single, double or triple, moves you on.',
    'The game ends when everyone has had as many turns as the first to finish; the fewest darts wins.',
  ].join(' ');
}

import type { HalveItSettings, HalveItTarget } from './halveIt';

/** Halve-It title: carries the round number. */
export function halveItTitle(round: number): string {
  return `Halve-It · Round ${round}`;
}

const shortTarget = (t: HalveItTarget): string =>
  t.kind === 'number' ? String(t.n) : t.kind === 'double' ? 'D' : t.kind === 'triple' ? 'T' : 'Bull';

const spokenTarget = (t: HalveItTarget): string =>
  t.kind === 'number' ? String(t.n) : t.kind === 'bull' ? 'the bull' : `any ${t.kind}`;

/** Title line 2: the targets in order, e.g. `20, 16, D, 14, 18, T, 17, Bull`. */
export function halveItRulesSummary(s: HalveItSettings): string {
  return s.targets.map(shortTarget).join(', ');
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
