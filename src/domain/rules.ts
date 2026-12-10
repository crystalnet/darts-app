import type { AtcSettings, X01Settings } from './types';

/**
 * Rules text generated from a game's settings, shown in the game title (summary) and the
 * "How to play" sheet (text). Pure functions; a new game type adds its own pair.
 */

/** Short one-line summary for the title, e.g. `501 · Double in · Double out · Best of 3`. */
export function x01RulesSummary(s: X01Settings): string {
  return [
    String(s.start),
    s.doubleIn && 'Double in',
    s.doubleOut && 'Double out',
    s.legsToWin > 1 && `Best of ${s.legsToWin * 2 - 1}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function x01RulesText(s: X01Settings): string {
  return [
    `Start at ${s.start}.`,
    'Each turn throw 3 darts and subtract the score.',
    s.doubleIn && 'Your score only counts once you have hit a double.',
    s.doubleOut
      ? 'Finish exactly on 0 with a double. Going below 0, to 1, or to 0 without a double is a bust: the turn scores nothing.'
      : 'Finish exactly on 0. Going below 0 is a bust: the turn scores nothing.',
    s.legsToWin > 1 ? `First to win ${s.legsToWin} legs wins.` : 'The first to finish wins.',
  ]
    .filter(Boolean)
    .join(' ');
}

export function atcRulesSummary(s: AtcSettings): string {
  return `Around the Clock · 1 to 20${s.bullFinish ? ', bull' : ''}`;
}

export function atcRulesText(s: AtcSettings): string {
  return [
    `Hit the numbers 1 to 20 in order${s.bullFinish ? ', then the bull' : ''}.`,
    'Each turn throw 3 darts at your current number; a hit, single, double or triple, moves you on.',
    'The game ends when everyone has had as many turns as the first to finish; the fewest darts wins.',
  ].join(' ');
}
