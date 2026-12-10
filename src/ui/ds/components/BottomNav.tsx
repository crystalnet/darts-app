import type { Navigate } from '../../nav'
import { Icon, type IconName } from '../atoms'
import './layouts.css'

type Tab = 'home' | 'stats' | 'history'
const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: 'home', label: 'Play', icon: 'sports_score' },
  { key: 'stats', label: 'Stats', icon: 'bar_chart' },
  { key: 'history', label: 'History', icon: 'history' },
]

export function BottomNav({ active, navigate }: { active: Tab; navigate: Navigate }) {
  return (
    <nav className="bnav" aria-label="Main">
      {TABS.map((t) => (
        <button
          key={t.key}
          type="button"
          className="bnav__tab"
          aria-current={t.key === active ? 'page' : undefined}
          onClick={() => navigate({ name: t.key })}
        >
          <Icon name={t.icon} />
          {t.label}
        </button>
      ))}
    </nav>
  )
}
