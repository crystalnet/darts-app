import { useState } from 'react';
import type { Player } from '../../domain/types';
import { Badge, TextInput } from '../ds/atoms';
import { EmptyNote, ListRow } from '../ds/molecules';
import { Sheet } from '../ds/components/Sheet';

/** Picks one player: a row showing the selection opens a sheet with a search field and the list. */
export default function PlayerSelect({ players, value, onChange }: {
  players: Player[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const current = players.find((p) => p.id === value);
  const q = query.trim().toLowerCase();
  const shown = q ? players.filter((p) => p.name.toLowerCase().includes(q)) : players;

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <ListRow title={current?.name ?? 'Choose player'} meta="Player" onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={close} title="Choose player">
        <TextInput
          kind="search"
          label="Search player"
          placeholder="Search player"
          autoComplete="off"
          value={query}
          onChange={setQuery}
        />
        {shown.map((p) => (
          <ListRow
            key={p.id}
            title={p.name}
            selected={p.id === value}
            trailing={p.isMe ? <Badge tone="primary">Me</Badge> : undefined}
            onClick={() => {
              onChange(p.id);
              close();
            }}
          />
        ))}
        {shown.length === 0 && <EmptyNote>No match</EmptyNote>}
      </Sheet>
    </>
  );
}
