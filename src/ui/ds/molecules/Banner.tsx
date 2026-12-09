import type { ReactNode } from 'react'

export function Banner({ tone, children }: { tone: 'info' | 'bust' | 'pass' | 'checkout'; children: ReactNode }) {
  return (
    <div role={tone === 'bust' ? 'alert' : 'status'} className={`banner banner--${tone}`}>
      {children}
    </div>
  )
}
