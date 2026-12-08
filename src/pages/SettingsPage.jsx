import { FolderOpen, HardDrive, Moon, ShieldCheck, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useToast } from '../hooks/useToast'
import { Button } from '../components/common/Button'
import { LoadingIndicator } from '../components/common/LoadingIndicator'

export function SettingsPage({ theme, onChangeTheme }) {
  const [appInfo, setAppInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [openingFolder, setOpeningFolder] = useState(false)
  const { showToast } = useToast()

  useEffect(() => {
    let active = true
    async function loadInfo() {
      try {
        if (window.weightflow?.app?.getInfo) {
          const info = await window.weightflow.app.getInfo()
          if (active) setAppInfo(info)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    loadInfo()
    return () => {
      active = false
    }
  }, [])

  const handleOpenDataFolder = async () => {
    if (!window.weightflow?.app?.openDataFolder || openingFolder) return
    setOpeningFolder(true)
    try {
      await window.weightflow.app.openDataFolder()
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : 'Could not open data folder.',
        type: 'error',
      })
    } finally {
      setOpeningFolder(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto px-6 py-6">
      <div className="mx-auto max-w-3xl space-y-5">
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight text-[var(--wf-text-primary)]">
            Settings
          </h2>
          <p className="mt-1 text-[13px] text-[var(--wf-text-secondary)]">
            Customize appearance, manage local data, and view application details.
          </p>
        </div>

        {/* Appearance Card */}
        <section className="rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-card)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-[16px] font-semibold text-[var(--wf-text-primary)]">
                Appearance
              </h3>
              <p className="mt-1 text-[13px] text-[var(--wf-text-secondary)]">
                Choose Light or Dark theme. Your preference is saved automatically.
              </p>
            </div>

            <div className="inline-flex rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-primary)] p-1">
              <button
                type="button"
                onClick={() => onChangeTheme('light')}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  theme === 'light'
                    ? 'bg-[var(--wf-blue)] text-white'
                    : 'text-[var(--wf-text-secondary)] hover:text-[var(--wf-text-primary)]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('dark')}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  theme === 'dark'
                    ? 'bg-[var(--wf-blue)] text-white'
                    : 'text-[var(--wf-text-secondary)] hover:text-[var(--wf-text-primary)]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>
        </section>

        {/* Local Data & Backup Card */}
        <section className="rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-card)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-[var(--wf-blue)]" />
                <h3 className="text-[16px] font-semibold text-[var(--wf-text-primary)]">
                  Local Data &amp; Backup
                </h3>
              </div>
              <p className="mt-1 text-[13px] text-[var(--wf-text-secondary)]">
                Your product catalog, uploaded invoices, and calculation history are stored locally
                on this PC.
              </p>
            </div>

            {appInfo?.userDataPath ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleOpenDataFolder}
                disabled={openingFolder}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>{openingFolder ? 'Opening...' : 'Open Data Folder'}</span>
              </Button>
            ) : null}
          </div>

          {loading ? (
            <div className="mt-4">
              <LoadingIndicator label="Checking local storage..." />
            </div>
          ) : appInfo?.userDataPath ? (
            <div className="mt-4 rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-primary)] px-3.5 py-2.5">
              <div className="text-[11px] font-medium uppercase tracking-wide text-[var(--wf-text-secondary)]">
                Storage Location
              </div>
              <div className="mt-1 break-all font-mono text-[12px] text-[var(--wf-text-primary)]">
                {appInfo.userDataPath}
              </div>
            </div>
          ) : null}
        </section>

        {/* About Card */}
        <section className="rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-card)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src="./icon.png"
                alt="WeightFlow"
                className="h-10 w-10 shrink-0 rounded-lg object-contain"
              />
              <div>
                <h3 className="text-[16px] font-semibold text-[var(--wf-text-primary)]">
                  WeightFlow
                </h3>
                <p className="text-[12px] text-[var(--wf-text-secondary)]">
                  Version {appInfo?.version || '0.1.0'} · Windows Desktop Edition
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--wf-success-bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--wf-success)]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>100% Offline</span>
            </span>
          </div>

          <p className="mt-3 text-[13px] text-[var(--wf-text-secondary)]">
            Desktop invoice processing and product shipment weight calculator. Works completely
            offline without external servers or cloud accounts.
          </p>
        </section>
      </div>
    </div>
  )
}
