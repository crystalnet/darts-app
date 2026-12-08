import { useState } from 'react';
import type { Dart, Multiplier } from '../../domain/types';

const SEGMENTS = [...Array.from({ length: 20 }, (_, i) => i + 1), 25];
const MODS: { label: string; m: 1 | 2 | 3 }[] = [
  { label: 'S', m: 1 },
  { label: 'D', m: 2 },
  { label: 'T', m: 3 },
];

interface Props {
  onDart: (d: Dart) => void;
  onUndo: () => void;
  canUndo: boolean;
  disabled?: boolean;
}

/** Number grid 1-20 + 25 with an S/D/T modifier that resets to S after every dart. */
export default function Keypad({ onDart, onUndo, canUndo, disabled }: Props) {
  const [mod, setMod] = useState<Multiplier>(1);

  const throwDart = (d: Dart) => {
    onDart(d);
    setMod(1);
  };

  return (
    <div className="keypad">
      <div className="keypad__mods">
        {MODS.map(({ label, m }) => (
          <button
            key={label}
            className={`btn keypad__mod${mod === m ? ' is-on' : ''}`}
            aria-pressed={mod === m}
            onClick={() => setMod(m)}
            disabled={disabled}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="keypad__grid">
        {SEGMENTS.map((s) => (
          <button
            key={s}
            className="btn keypad__key"
            // the bull has no treble
            disabled={disabled || (s === 25 && mod === 3)}
            onClick={() => throwDart({ segment: s, multiplier: mod === 0 ? 1 : mod })}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="keypad__actions">
        <button
          className="btn keypad__miss"
          disabled={disabled}
          onClick={() => throwDart({ segment: 0, multiplier: 0 })}
        >
          Miss
        </button>
        <button className="btn keypad__undo" disabled={!canUndo} onClick={onUndo}>
          Undo
        </button>
      </div>
    </div>
  );
}
