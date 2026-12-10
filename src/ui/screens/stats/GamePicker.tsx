import { useState } from 'react'
import { ListRow } from '../../ds/molecules'
import { Sheet } from '../../ds/components/Sheet'
import { GAMES, gameName, type GameKey } from '../../games'

/** Picks the game to show stats for. Five full names don't fit a Segmented, so it is a row opening a sheet. */
export default function GamePicker({ value, onChange }: { value: GameKey; onChange: (g: GameKey) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <ListRow title={gameName(value)} meta="Game" onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Choose game">
        {GAMES.map((g) => (
          <ListRow
            key={g.key}
            title={g.name}
            selected={g.key === value}
            onClick={() => {
              onChange(g.key)
              setOpen(false)
            }}
          />
        ))}
      </Sheet>
    </>
  )
}
