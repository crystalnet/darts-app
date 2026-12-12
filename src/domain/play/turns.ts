/**
 * The other players in throwing order: seating order after `current`, wrapping around.
 * Ids for which `last(id)` is true (e.g. already finished) go to the end.
 */
export function throwOrder(playerIds: string[], current: string, last?: (id: string) => boolean): string[] {
  const i = playerIds.indexOf(current);
  const others = [...playerIds.slice(i + 1), ...playerIds.slice(0, i)];
  if (!last) return others;
  return [...others.filter((id) => !last(id)), ...others.filter((id) => last(id))];
}

/** Split a throw list into runs of consecutive items sharing a key (one run = one turn). */
export function groupTurns<T>(items: T[], keyOf: (item: T) => string): T[][] {
  const groups: T[][] = [];
  let prev: string | null = null;
  for (const item of items) {
    const key = keyOf(item);
    if (key === prev) groups[groups.length - 1].push(item);
    else groups.push([item]);
    prev = key;
  }
  return groups;
}
