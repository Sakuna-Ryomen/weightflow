import { FileText, Upload, X } from 'lucide-react'
import { useRef, useState } from 'react'

export function FileUploadArea({ selectedFile, onSelectFile, onRemoveFile, onInvalidFile }) {
  const [dragging, setDragging] = useState(false)
  const fileInputRef = useRef(null)

  const handleFile = (file) => {
    if (!file) return
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      if (onInvalidFile) {
        onInvalidFile('Please select a valid PDF invoice file (.pdf).')
      }
      return
    }
    onSelectFile(file)
  }

  return (
    <div>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          handleFile(file)
          event.target.value = ''
        }}
      />

      {selectedFile ? (
        <div className="flex items-center justify-between rounded-md border border-[var(--wf-border)] bg-[var(--wf-blue-bg)] px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-[var(--wf-blue)]" />
            <span className="truncate text-[13px] font-medium text-[var(--wf-text-primary)]">
              {selectedFile.name}
            </span>
            <span className="shrink-0 text-[12px] text-[var(--wf-text-secondary)]">
              ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
            </span>
          </div>
          <button
            type="button"
            onClick={onRemoveFile}
            className="rounded p-1 text-[var(--wf-text-secondary)] hover:bg-[var(--wf-bg-hover)] hover:text-[var(--wf-danger)]"
            aria-label="Remove attachment"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            handleFile(event.dataTransfer.files?.[0])
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer items-center justify-center gap-2.5 rounded-md border border-dashed px-4 py-3 text-[13px] transition-colors ${
            dragging
              ? 'border-[var(--wf-blue)] bg-[var(--wf-blue-bg)] text-[var(--wf-blue)]'
              : 'border-[var(--wf-border)] bg-[var(--wf-bg-primary)] text-[var(--wf-text-secondary)] hover:border-[var(--wf-blue)]/60 hover:bg-[var(--wf-blue-bg)]/50'
          }`}
        >
          <Upload className="h-4 w-4 shrink-0 text-[var(--wf-blue)]" />
          <span>
            Drag and drop a PDF invoice here, or{' '}
            <span className="font-medium text-[var(--wf-blue)]">browse file</span>
          </span>
        </div>
      )}
    </div>
  )
}
