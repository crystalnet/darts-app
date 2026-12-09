import { useId, type ReactNode } from 'react'

/** Labelled wrapper for custom controls (TextInput has its own label). The group is named by the label. */
export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  const id = useId()
  return (
    <div className="mfield" role="group" aria-labelledby={`${id}-label`}>
      <div id={`${id}-label`} className="mfield__label">
        {label}
      </div>
      {children}
      {error && (
        <div className="mfield__error" role="alert">
          {error}
        </div>
      )}
    </div>
  )
}
