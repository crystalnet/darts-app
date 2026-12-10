import type { ReactNode } from 'react'

/** Vertical stack with the standard gap; groups the parts inside a layout slot. */
export function Stack({ children }: { children: ReactNode }) {
  return <div className="ds-stack">{children}</div>
}
