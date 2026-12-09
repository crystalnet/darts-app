import type { ReactNode } from 'react'
import { GAMES, type GameKey } from '../../games'
import { Button } from '../atoms'
import { TopBar } from '../molecules'
import { AppScreen } from './AppScreen'

type Props = {
  title: string
  gameKey: GameKey
  onBack: () => void
  children: ReactNode
  startLabel?: string
  onStart: () => void
  startDisabled?: boolean
}

/** Setup screen: TopBar with back, game photo, sections, one full-width Start at the bottom. */
export function SetupLayout({ title, gameKey, onBack, children, startLabel = 'Start', onStart, startDisabled }: Props) {
  const meta = GAMES.find((g) => g.key === gameKey)!
  return (
    <AppScreen
      top={<TopBar title={title} onBack={onBack} />}
      bottomAction={
        <Button variant="filled" size="xl" block onClick={onStart} disabled={startDisabled}>
          {startLabel}
        </Button>
      }
    >
      <img className="setup__hero" src={import.meta.env.BASE_URL + meta.image} alt="" />
      <div className="setup__sections">{children}</div>
    </AppScreen>
  )
}
