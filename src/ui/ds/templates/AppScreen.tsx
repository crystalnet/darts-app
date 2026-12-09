import type { ReactNode } from 'react'
import '../components/layouts.css'

type Props = { top?: ReactNode; children: ReactNode; bottomAction?: ReactNode; nav?: ReactNode; backdrop?: ReactNode }

/** Page frame: content scrolls, bottomAction sits fixed above nav, content centred at --content-max. */
export function AppScreen({ top, children, bottomAction, nav, backdrop }: Props) {
  return (
    <div className="app-screen">
      {backdrop && (
        <div className="app-screen__backdrop" aria-hidden="true">
          {backdrop}
        </div>
      )}
      {top && <div className="app-screen__top">{top}</div>}
      <main className="app-screen__body">{children}</main>
      {bottomAction && <div className="app-screen__bottom">{bottomAction}</div>}
      {nav && <div className="app-screen__nav">{nav}</div>}
    </div>
  )
}
