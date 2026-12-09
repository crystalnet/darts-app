import type { ButtonHTMLAttributes } from 'react'
import { Icon, type IconName } from './Icon'

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & { icon: IconName; label: string }

export function IconButton({ icon, label, className, type = 'button', ...rest }: Props) {
  return (
    <button type={type} aria-label={label} className={['icon-btn', className].filter(Boolean).join(' ')} {...rest}>
      <Icon name={icon} />
    </button>
  )
}
