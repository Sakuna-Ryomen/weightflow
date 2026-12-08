export function Input({
  label,
  id,
  error,
  helperText,
  className = '',
  ...props
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={id} className="text-[13px] font-medium text-[var(--wf-text-primary)]">
          {label}
        </label>
      ) : null}
      <input
        id={id}
        className={`h-9 w-full rounded-md border bg-[var(--wf-bg-card)] px-3 text-[13px] text-[var(--wf-text-primary)] placeholder:text-[var(--wf-text-secondary)]/70 focus:outline-none focus:ring-2 ${
          error
            ? 'border-[var(--wf-danger)] focus:border-[var(--wf-danger)] focus:ring-[var(--wf-danger)]/20'
            : 'border-[var(--wf-border)] focus:border-[var(--wf-blue)] focus:ring-[var(--wf-blue)]/20'
        } ${className}`}
        {...props}
      />
      {error ? (
        <span className="text-[12px] text-[var(--wf-danger)]">{error}</span>
      ) : helperText ? (
        <span className="text-[12px] text-[var(--wf-text-secondary)]">{helperText}</span>
      ) : null}
    </div>
  )
}
