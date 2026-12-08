import { useEffect, useRef, useState } from 'react'

export function Dropdown({ trigger, items = [], align = 'right' }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  return (
    <div className="relative inline-flex" ref={containerRef}>
      <div
        onClick={(event) => {
          event.stopPropagation()
          setOpen((prev) => !prev)
        }}
      >
        {trigger}
      </div>
      {open ? (
        <div
          className={`absolute top-full z-30 mt-1 min-w-[140px] rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-card)] py-1 shadow-sm ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {items.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.label}
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  setOpen(false)
                  item.onClick()
                }}
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] transition-colors ${
                  item.variant === 'danger'
                    ? 'text-[var(--wf-danger)] hover:bg-[var(--wf-danger-bg)]'
                    : 'text-[var(--wf-text-primary)] hover:bg-[var(--wf-bg-hover)]/60'
                }`}
              >
                {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
