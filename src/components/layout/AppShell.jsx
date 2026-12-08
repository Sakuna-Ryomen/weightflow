import { PanelLeftOpen } from 'lucide-react'

export function AppShell({
  sidebar,
  sidebarCollapsed,
  onExpandSidebar,
  headerTitle,
  headerRight = null,
  children,
}) {
  return (
    <div className="relative flex h-full w-full overflow-hidden bg-[var(--wf-bg-primary)] text-[var(--wf-text-primary)]">
      {sidebar}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-13 shrink-0 items-center justify-between border-b border-[var(--wf-border)] bg-[var(--wf-bg-card)] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {sidebarCollapsed ? (
              <button
                type="button"
                onClick={onExpandSidebar}
                className="rounded-md p-1.5 text-[var(--wf-text-secondary)] hover:bg-[var(--wf-bg-hover)]/60 hover:text-[var(--wf-text-primary)]"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            ) : null}
            <h1 className="truncate text-[16px] font-semibold text-[var(--wf-text-primary)]">
              {headerTitle}
            </h1>
          </div>
          {headerRight ? <div className="flex items-center gap-2">{headerRight}</div> : null}
        </header>
        <main className="relative min-h-0 flex-1 overflow-hidden">{children}</main>
      </div>
    </div>
  )
}
