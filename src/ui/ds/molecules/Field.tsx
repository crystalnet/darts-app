import type { ReactNode } from 'react'

/** Labelled wrapper for custom controls (TextInput has its own label). */
export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="mfield">
      <div className="mfield__label">{label}</div>
      {children}
      {error && (
        <div className="mfield__error" role="alert">
          {error}
        </div>
      )}
    </div>
  )
}
