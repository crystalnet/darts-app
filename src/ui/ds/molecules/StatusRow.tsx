import type { ReactNode } from 'react'

/** One row for a game's rule badges and banners; reserves a banner's height. */
export function StatusRow({ children }: { children: ReactNode }) {
  return <div className="ds-statusrow">{children}</div>
}
