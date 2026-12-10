import { useEffect, useRef, useState } from 'react';
import type { Player } from '../../domain/types';
import { TextInput } from '../ds/atoms';

/** Dropdown for one player: shows the selection, opens a searchable list. */
export default function PlayerSelect({ players, value, onChange }: {
  players: Player[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const box = useRef<HTMLDivElement>(null);

  // close when tapping anywhere outside
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const current = players.find((p) => p.id === value);
  const q = query.trim().toLowerCase();
  const shown = q ? players.filter((p) => p.name.toLowerCase().includes(q)) : players;

  const choose = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="pselect" ref={box}>
      <button
        className="btn pselect__button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Player"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="pselect__name">{current?.name ?? 'Choose player'}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="pselect__panel">
          <TextInput
            kind="search"
            label="Search player"
            placeholder="Search player"
            autoComplete="off"
            value={query}
            onChange={setQuery}
          />
          <ul className="pselect__list" role="listbox" aria-label="Players">
            {shown.map((p) => (
              <li key={p.id}>
                <button
                  role="option"
                  aria-selected={p.id === value}
                  className={`pselect__option${p.id === value ? ' is-on' : ''}`}
                  onClick={() => choose(p.id)}
                >
                  {p.name}
                  {p.isMe && <span className="pselect__me">me</span>}
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="pselect__empty">No match</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
