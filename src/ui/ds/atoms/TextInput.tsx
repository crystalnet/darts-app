import { useId, useState, type InputHTMLAttributes } from 'react'
import { IconButton } from './IconButton'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'type' | 'value'> & {
  kind: 'text' | 'password' | 'search'
  label: string
  value: string
  onChange: (v: string) => void
  error?: string
}

export function TextInput({ kind, label, value, onChange, error, id, ...rest }: Props) {
  const auto = useId()
  const inputId = id ?? auto
  const errorId = `${inputId}-error`
  const [shown, setShown] = useState(false)
  const type = kind === 'password' && shown ? 'text' : kind
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label htmlFor={inputId} className="field__label">
        {label}
      </label>
      <div className="field__box">
        <input
          id={inputId}
          className="field__input"
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          {...rest}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        {kind === 'password' && (
          <IconButton
            icon={shown ? 'visibility_off' : 'visibility'}
            label={shown ? 'Hide password' : 'Show password'}
            onClick={() => setShown((s) => !s)}
          />
        )}
      </div>
      {error && (
        <div id={errorId} className="field__error" role="alert">
          {error}
        </div>
      )}
    </div>
  )
}
