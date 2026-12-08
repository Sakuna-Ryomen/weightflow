import { Loader2 } from 'lucide-react'

export function LoadingIndicator({ label = 'Loading...', size = 'md' }) {
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'
  return (
    <div className="inline-flex items-center gap-2 text-[13px] text-[var(--wf-text-secondary)]">
      <Loader2 className={`${iconSize} animate-spin text-[var(--wf-blue)]`} />
      {label ? <span>{label}</span> : null}
    </div>
  )
}
