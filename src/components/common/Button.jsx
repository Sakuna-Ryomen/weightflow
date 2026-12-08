export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  disabled = false,
  ...props
}) {
  const baseStyles =
    'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--wf-blue)]/30 disabled:cursor-not-allowed disabled:opacity-50'

  const variantStyles = {
    primary: 'bg-[var(--wf-blue)] text-white hover:bg-[var(--wf-blue-hover)]',
    secondary:
      'border border-[var(--wf-border)] bg-[var(--wf-bg-card)] text-[var(--wf-text-primary)] hover:bg-[var(--wf-bg-hover)]/60',
    ghost:
      'text-[var(--wf-text-secondary)] hover:bg-[var(--wf-bg-hover)]/60 hover:text-[var(--wf-text-primary)]',
    danger: 'bg-[var(--wf-danger)] text-white hover:bg-[var(--wf-danger-hover)]',
  }

  const sizeStyles = {
    sm: 'h-8 px-3 text-[12px]',
    md: 'h-9 px-4 text-[13px]',
    lg: 'h-10 px-5 text-[14px]',
  }

  return (
    <button
      type={type}
      disabled={disabled}
      className={`${baseStyles} ${variantStyles[variant] || variantStyles.primary} ${sizeStyles[size] || sizeStyles.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
