import { useEffect, useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { Button, SectionHeading, TextInput } from '../ds/atoms';
import { Banner, EmptyNote, PlayerRow, SettingRow } from '../ds/molecules';
import { EditSheet } from '../ds/components/EditSheet';
import { api, ApiError, AuthError } from '../../api/client';
import type { Player } from '../../domain/types';
import { loadRecent, type GameType } from '../../storage/recentPlayers';
import type { Navigate } from '../nav';
import { cachedPlayers, cachePlayers, loadPlayers } from '../playersCache';

export const MAX_PLAYERS = 6;
const TAKEN = 'Name already taken – pick it from the list';
const OFFLINE = 'Could not save. Check your connection.';

const norm = (s: string) => s.trim().toLowerCase();

/** Setup's initial selection: the last lineup of this game type, else "me" (from the cache). */
export function initialSelection(type: GameType): string[] {
  const { last } = loadRecent(type);
  if (last.length) return last;
  return cachedPlayers()
    .filter((p) => p.isMe)
    .slice(0, 1)
    .map((p) => p.id);
}

type Props = {
  type: GameType;
  /** selected ids in throw order */
  selected: string[];
  setSelected: Dispatch<SetStateAction<string[]>>;
  navigate: Navigate;
};

/** Pick players for a game (ordered), find/add players, rename and mark "me". */
export default function PlayerPicker({ type, selected, setSelected, navigate }: Props) {
  const [players, setPlayers] = useState<Player[]>(cachedPlayers);
  const [loaded, setLoaded] = useState(false);
  const [recent] = useState(() => loadRecent(type).recent);
  const [extra, setExtra] = useState<string[]>([]); // picked via search/add this visit: stay listed
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<{ id: string; error: string } | null>(null);
  const busy = useRef(false);
  const hasHistory = recent.length > 0;

  useEffect(() => {
    let alive = true;
    loadPlayers()
      .then((list) => {
        if (!alive) return;
        // merge by id: server list plus anything added locally while loading
        setPlayers((prev) => {
          const ids = new Set(list.map((p) => p.id));
          return [...list, ...prev.filter((p) => !ids.has(p.id))];
        });
        if (list.length === 0) return;
        const known = new Set(list.map((p) => p.id));
        const me = list.find((p) => p.isMe);
        setSelected((s) => {
          const kept = s.filter((id) => known.has(id));
          // first use: "me" goes first by default
          if (kept.length === 0 && !hasHistory && me) return [me.id];
          return kept.length === s.length ? s : kept;
        });
      })
      .catch((e) => {
        if (alive && e instanceof AuthError) navigate({ name: 'login' });
      })
      .finally(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [navigate, setSelected, hasHistory]);

  function update(fn: (prev: Player[]) => Player[]) {
    setPlayers((prev) => {
      const next = fn(prev);
      cachePlayers(next);
      return next;
    });
  }

  /** Single in-flight guard for all mutations; `fail` shows the error where it belongs. */
  async function run(fn: () => Promise<void>, fail: (msg: string) => void) {
    if (busy.current) return;
    busy.current = true;
    try {
      await fn();
    } catch (e) {
      if (e instanceof AuthError) navigate({ name: 'login' });
      else if (e instanceof ApiError && e.status === 409) {
        fail(TAKEN);
        // someone else has it: refresh so it shows up in the search results
        loadPlayers()
          .then((list) => update((prev) => [...list, ...prev.filter((p) => !list.some((l) => l.id === p.id))]))
          .catch(() => undefined);
      } else fail(OFFLINE);
    } finally {
      busy.current = false;
    }
  }

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= MAX_PLAYERS ? s : [...s, id]));

  /** select (never deselect) and keep it listed */
  const pick = (id: string) => {
    setSelected((s) => (s.includes(id) || s.length >= MAX_PLAYERS ? s : [...s, id]));
    setExtra((x) => (x.includes(id) ? x : [...x, id]));
    setQuery('');
    setError(selected.includes(id) || selected.length < MAX_PLAYERS ? '' : `Up to ${MAX_PLAYERS} players per game`);
  };

  const q = norm(query);
  const taken = q !== '' && players.some((p) => norm(p.name) === q);

  function add(e?: FormEvent) {
    e?.preventDefault();
    const name = query.trim();
    if (!name || taken) return;
    const p: Player = { id: crypto.randomUUID(), name, isMe: false };
    void run(async () => {
      await api.addPlayer(p);
      // mirrors the server: the first player becomes "me" when nobody is
      update((prev) => [...prev, { ...p, isMe: !prev.some((x) => x.isMe) }]);
      pick(p.id);
    }, setError);
  }

  async function saveEdit(value: string) {
    if (!editing) return;
    const { id } = editing;
    const name = value.trim();
    const fail = (msg: string) => setEditing((ed) => ed && { ...ed, error: msg });
    fail('');
    if (!name) return fail('Enter a name');
    if (players.some((p) => p.id !== id && norm(p.name) === norm(name))) return fail(TAKEN);
    if (name === players.find((p) => p.id === id)?.name) return setEditing(null);
    await run(async () => {
      await api.updatePlayer(id, { name });
      update((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p)));
      setEditing(null);
    }, fail);
  }

  function markMe(id: string) {
    void run(
      async () => {
        // the server clears the previous "me" atomically
        await api.updatePlayer(id, { isMe: true });
        update((prev) => prev.map((p) => ({ ...p, isMe: p.id === id })));
      },
      (msg) => setEditing((ed) => ed && { ...ed, error: msg }),
    );
  }

  const byId = new Map(players.map((p) => [p.id, p]));
  const shown: Player[] = q
    ? players.filter((p) => norm(p.name).includes(q))
    : hasHistory
      ? [...new Set([...recent, ...extra, ...selected])].flatMap((id) => byId.get(id) ?? [])
      : players;

  const editingPlayer = editing ? byId.get(editing.id) : undefined;

  return (
    <section className="picker">
      <SectionHeading>Players (throw order, up to {MAX_PLAYERS})</SectionHeading>
      <form onSubmit={add}>
        <TextInput
          kind="search"
          label="Find or add player"
          placeholder="Find or add player"
          autoComplete="off"
          value={query}
          onChange={(v) => {
            setQuery(v);
            setError('');
          }}
        />
      </form>
      {taken && <EmptyNote>{TAKEN}</EmptyNote>}
      {q && !taken && (
        <Button variant="tonal" block onClick={() => add()}>
          Add &apos;{query.trim()}&apos;
        </Button>
      )}
      {error && <Banner tone="bust">{error}</Banner>}
      {players.length === 0 && loaded && !q && <EmptyNote>No players yet. Type a name to add one.</EmptyNote>}
      <div className="picker__list">
        {shown.map((p) => {
          const idx = selected.indexOf(p.id);
          return (
            <PlayerRow
              key={p.id}
              order={idx >= 0 ? idx + 1 : undefined}
              name={p.name}
              isMe={p.isMe}
              selected={idx >= 0}
              onClick={() => (q ? pick(p.id) : toggle(p.id))}
              onEdit={() => setEditing({ id: p.id, error: '' })}
            />
          );
        })}
      </div>
      <EditSheet
        open={!!editingPlayer}
        title="Player name"
        initial={editingPlayer?.name ?? ''}
        error={editing?.error || undefined}
        onSave={saveEdit}
        onCancel={() => setEditing(null)}
        extra={
          editingPlayer && (
            <SettingRow label="This is me" checked={editingPlayer.isMe} onChange={(on) => on && markMe(editingPlayer.id)} />
          )
        }
      />
    </section>
  );
}
