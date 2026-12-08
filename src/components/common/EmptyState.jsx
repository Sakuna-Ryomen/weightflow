export function EmptyState({ icon: Icon, title, description, action = null, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--wf-border)] bg-[var(--wf-bg-card)] px-6 py-10 text-center ${className}`}
    >
      {Icon ? (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--wf-blue-bg)] text-[var(--wf-blue)]">
          <Icon className="h-5 w-5" />
        </div>
      ) : null}
      <h3 className="text-[16px] font-semibold text-[var(--wf-text-primary)]">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-md text-[13px] text-[var(--wf-text-secondary)]">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
