import { X } from 'lucide-react'
import { useEffect } from 'react'

export function Dialog({ open, onClose, title, description, children, maxWidth = 'max-w-md' }) {
  useEffect(() => {
    if (!open) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-card)] p-5 shadow-sm`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--wf-text-primary)]">{title}</h2>
            {description ? (
              <p className="mt-1 text-[13px] text-[var(--wf-text-secondary)]">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[var(--wf-text-secondary)] hover:bg-[var(--wf-bg-hover)] hover:text-[var(--wf-text-primary)]"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
