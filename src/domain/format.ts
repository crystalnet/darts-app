// Display formatting shared by every screen. Pure strings, no React.
export { targetLabel as halveItTargetLabel } from './halveIt';

/** Shown where there is no value yet. */
export const DASH = '–';

/** One decimal, or a dash when there is no value. */
export const average = (n: number | null | undefined): string => (n == null ? DASH : n.toFixed(1));

/** Ratio (0..1) as a whole percent, or a dash when there is no value. */
export const percent = (r: number | null): string => (r == null ? DASH : `${Math.round(r * 100)}%`);

/** "1 dart", "6 darts"; pass `many` for irregular plurals. */
export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** "A", "A and B", "A, B and C". */
export function nameList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** "A wins", or "A and B tie" when several players share the win. */
export function winnerHeadline(names: string[]): string {
  if (names.length === 0) return 'Game over';
  if (names.length === 1) return `${names[0]} wins`;
  return `${nameList(names)} tie`;
}

/** Around-the-clock target: 25 is the bull, null means the player has finished. */
export const atcTargetLabel = (t: number | null): string => (t === null ? 'Finished' : t === 25 ? 'Bull' : String(t));
