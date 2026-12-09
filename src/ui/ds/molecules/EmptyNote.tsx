import type { ReactNode } from 'react'

export function EmptyNote({ children, loading }: { children: ReactNode; loading?: boolean }) {
  return (
    <p className="empty-note" role={loading ? 'status' : undefined} aria-busy={loading || undefined}>
      {children}
    </p>
  )
}
