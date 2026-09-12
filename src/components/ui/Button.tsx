import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'

const styles: Record<Variant, string> = {
  primary:
    'bg-teal text-white hover:bg-teal-mid border border-teal shadow-none',
  secondary:
    'bg-white text-ink border border-line hover:border-teal-light hover:text-teal',
  ghost: 'bg-transparent text-slate border border-transparent hover:bg-mist/60 hover:text-ink',
  danger: 'bg-white text-coral border border-coral/40 hover:bg-coral/5',
  success: 'bg-risk-low text-white border border-risk-low hover:opacity-90',
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  children: ReactNode
  size?: 'sm' | 'md'
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: Props) {
  return (
    <button
      type="button"
      className={[
        'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-45',
        size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2.5 text-base',
        styles[variant],
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  )
}
