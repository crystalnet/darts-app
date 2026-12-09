import type { ButtonHTMLAttributes } from 'react'
import { Icon, type IconName } from './Icon'

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger-text' | 'danger'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant: ButtonVariant
  size?: 'm' | 'l' | 'xl'
  icon?: IconName
  block?: boolean
}

export function Button({ variant, size = 'm', icon, block, className, children, type = 'button', ...rest }: Props) {
  const cls = ['ds-btn', `ds-btn--${variant}`, `ds-btn--${size}`, block && 'ds-btn--block', className].filter(Boolean).join(' ')
  return (
    <button type={type} className={cls} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  )
}
