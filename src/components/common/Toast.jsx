import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ToastContext } from '../../hooks/useToast'

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    ({ message, type = 'info', duration = 3500 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [...prev, { id, message, type }])
      if (duration > 0) {
        setTimeout(() => {
          removeToast(id)
        }, duration)
      }
    },
    [removeToast],
  )

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed right-4 bottom-4 z-50 flex w-80 flex-col gap-2">
        {toasts.map((toast) => {
          const styles = {
            success:
              'border-[var(--wf-success)]/30 bg-[var(--wf-success-bg)] text-[var(--wf-success)]',
            error:
              'border-[var(--wf-danger)]/30 bg-[var(--wf-danger-bg)] text-[var(--wf-danger)]',
            info: 'border-[var(--wf-border)] bg-[var(--wf-bg-card)] text-[var(--wf-text-primary)]',
          }
          const icons = {
            success: CheckCircle2,
            error: AlertCircle,
            info: Info,
          }
          const Icon = icons[toast.type] || Info
          return (
            <div
              key={toast.id}
              className={`flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-[13px] shadow-sm ${
                styles[toast.type] || styles.info
              }`}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="flex-1">{toast.message}</span>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="rounded p-0.5 opacity-70 hover:opacity-100"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
