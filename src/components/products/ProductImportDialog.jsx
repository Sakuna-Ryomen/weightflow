import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useToast } from '../../hooks/useToast'
import { Button } from '../common/Button'
import { Dialog } from '../common/Dialog'
import { LoadingIndicator } from '../common/LoadingIndicator'

const SAMPLE_CSV_CONTENT = [
  'Product Name,Weight (kg),Qty per Box',
  'La French Cuddle 30ml,12.5,48',
  'Face Wash 100ml,16,72',
  'Body Lotion 200ml,18.2,36',
].join('\n')

const ROW_STATUS_BADGES = {
  new: {
    label: 'New',
    className: 'bg-[var(--wf-success-bg)] text-[var(--wf-success)]',
  },
  existing: {
    label: 'Existing',
    className: 'bg-[var(--wf-blue-bg)] text-[var(--wf-blue)]',
  },
  invalid: {
    label: 'Invalid',
    className: 'bg-[var(--wf-danger-bg)] text-[var(--wf-danger)]',
  },
}

function ProductImportDialogContent({ onClose, onImported }) {
  const { showToast } = useToast()
  const fileInputRef = useRef(null)

  const [dragging, setDragging] = useState(false)
  const [parsing, setParsing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [parsedResult, setParsedResult] = useState(null)
  const [duplicateMode, setDuplicateMode] = useState('skip')

  const handleClose = () => {
    if (parsing || importing) return
    onClose()
  }

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'weightflow-products-sample.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const processFile = async (file) => {
    if (!file || parsing || importing) return

    if (!/\.(xlsx|csv)$/i.test(file.name)) {
      setErrorMessage('Only .xlsx and .csv spreadsheet files are supported.')
      setParsedResult(null)
      return
    }

    const api = window.weightflow?.products
    if (!api?.parseSpreadsheet) {
      setErrorMessage('Spreadsheet import bridge is unavailable.')
      setParsedResult(null)
      return
    }

    setParsing(true)
    setErrorMessage('')
    setParsedResult(null)

    try {
      const buffer = await file.arrayBuffer()
      const response = await api.parseSpreadsheet({
        fileName: file.name,
        bytes: new Uint8Array(buffer),
      })

      if (!response?.ok || !response.data) {
        setErrorMessage(response?.error || 'Failed to parse spreadsheet.')
        return
      }

      setParsedResult(response.data)
      setDuplicateMode('skip')
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to parse spreadsheet.',
      )
    } finally {
      setParsing(false)
    }
  }

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) {
      processFile(file)
    }
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    if (parsing || importing) return
    setDragging(true)
  }

  const handleDragLeave = (event) => {
    event.preventDefault()
    setDragging(false)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    if (parsing || importing) return
    const file = event.dataTransfer?.files?.[0]
    if (file) {
      processFile(file)
    }
  }

  const validRows = useMemo(
    () => (Array.isArray(parsedResult?.validRows) ? parsedResult.validRows : []),
    [parsedResult],
  )
  const existingRows = useMemo(
    () => (Array.isArray(parsedResult?.existingRows) ? parsedResult.existingRows : []),
    [parsedResult],
  )
  const invalidRows = useMemo(
    () => (Array.isArray(parsedResult?.invalidRows) ? parsedResult.invalidRows : []),
    [parsedResult],
  )

  const previewRows = useMemo(
    () =>
      [...validRows, ...existingRows, ...invalidRows].sort((a, b) => {
        const sheetDiff = Number(a.sheetIndex ?? 0) - Number(b.sheetIndex ?? 0)
        if (sheetDiff !== 0) return sheetDiff
        return Number(a.rowNumber) - Number(b.rowNumber)
      }),
    [validRows, existingRows, invalidRows],
  )

  const hasMultipleSheets = (parsedResult?.sheetNames?.length || 0) > 1

  const rowsToImport = useMemo(
    () => [...validRows, ...(duplicateMode === 'update' ? existingRows : [])],
    [validRows, existingRows, duplicateMode],
  )

  const handleImport = async () => {
    if (parsing || importing || rowsToImport.length === 0) return

    const api = window.weightflow?.products
    if (!api?.bulkImport) {
      setErrorMessage('Bulk import bridge is unavailable.')
      return
    }

    setImporting(true)
    setErrorMessage('')

    try {
      const response = await api.bulkImport({
        rows: rowsToImport,
        duplicateMode,
      })

      if (!response?.ok || !response.data) {
        const message = response?.error || 'Failed to import products.'
        setErrorMessage(message)
        showToast({ message, type: 'error' })
        return
      }

      const inserted = Number(response.data.inserted || 0)
      const updated = Number(response.data.updated || 0)
      const skipped =
        duplicateMode === 'skip'
          ? existingRows.length + Number(response.data.skipped || 0)
          : Number(response.data.skipped || 0)

      await onImported?.()
      showToast({
        message: `Import complete: ${inserted} added, ${updated} updated, ${skipped} skipped.`,
        type: 'success',
      })
      onClose()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to import products.'
      setErrorMessage(message)
      showToast({ message, type: 'error' })
    } finally {
      setImporting(false)
    }
  }

  return (
    <Dialog
      open
      onClose={handleClose}
      title="Import Products from Excel / CSV"
      description="Upload an .xlsx or .csv file with Product Name, Weight (kg), and Qty per Box columns."
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Top Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDownloadSample}
            disabled={parsing || importing}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Sample CSV</span>
          </Button>
          {parsedResult ? (
            <span className="text-[12px] text-[var(--wf-text-secondary)]">
              Loaded <span className="font-medium text-[var(--wf-text-primary)]">{parsedResult.fileName}</span>
              {parsedResult.sheetName ? ` (${parsedResult.sheetName})` : ''}
            </span>
          ) : null}
        </div>

        {/* Dropzone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center transition-colors ${
            dragging
              ? 'border-[var(--wf-blue)] bg-[var(--wf-blue-bg)]'
              : 'border-[var(--wf-border)] bg-[var(--wf-bg-primary)]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.csv"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Choose Excel or CSV file"
          />

          {parsing ? (
            <LoadingIndicator label="Reading spreadsheet..." />
          ) : (
            <>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--wf-blue-bg)] text-[var(--wf-blue)]">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <p className="text-[13px] font-medium text-[var(--wf-text-primary)]">
                Drag and drop an .xlsx or .csv file here
              </p>
              <p className="mt-0.5 text-[12px] text-[var(--wf-text-secondary)]">
                Supports Excel workbooks and CSV spreadsheets up to 15 MB
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{parsedResult ? 'Choose Another File' : 'Browse File'}</span>
              </Button>
            </>
          )}
        </div>

        {/* Error Notice */}
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-[var(--wf-danger)]/30 bg-[var(--wf-danger-bg)] px-3 py-2.5 text-[13px] text-[var(--wf-danger)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {/* Parsed Summary + Preview Table */}
        {parsedResult ? (
          <div className="space-y-3">
            {/* Summary Counts */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--wf-success-bg)] px-2.5 py-1 text-[var(--wf-success)]">
                  <span>New:</span>
                  <span className="tabular-nums">{validRows.length}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--wf-blue-bg)] px-2.5 py-1 text-[var(--wf-blue)]">
                  <span>Existing:</span>
                  <span className="tabular-nums">{existingRows.length}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--wf-danger-bg)] px-2.5 py-1 text-[var(--wf-danger)]">
                  <span>Invalid:</span>
                  <span className="tabular-nums">{invalidRows.length}</span>
                </span>
              </div>

              <span className="text-[12px] text-[var(--wf-text-secondary)]">
                {parsedResult.totalRows} total {parsedResult.totalRows === 1 ? 'row' : 'rows'}
              </span>
            </div>

            {/* Duplicate Handling Selector */}
            {existingRows.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-primary)] px-3 py-2.5">
                <span className="text-[12px] font-medium text-[var(--wf-text-primary)]">
                  {existingRows.length} matching{' '}
                  {existingRows.length === 1 ? 'product already exists' : 'products already exist'}:
                </span>
                <div className="flex flex-wrap items-center gap-4 text-[12px]">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--wf-text-primary)]">
                    <input
                      type="radio"
                      name="duplicate-mode"
                      value="skip"
                      checked={duplicateMode === 'skip'}
                      onChange={() => setDuplicateMode('skip')}
                      disabled={importing}
                      className="accent-[var(--wf-blue)]"
                    />
                    <span>Skip existing</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--wf-text-primary)]">
                    <input
                      type="radio"
                      name="duplicate-mode"
                      value="update"
                      checked={duplicateMode === 'update'}
                      onChange={() => setDuplicateMode('update')}
                      disabled={importing}
                      className="accent-[var(--wf-blue)]"
                    />
                    <span>Update Weight &amp; Qty</span>
                  </label>
                </div>
              </div>
            ) : null}

            {/* Scrollable Preview Table */}
            {previewRows.length === 0 ? (
              <div className="rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-primary)] px-4 py-6 text-center text-[13px] text-[var(--wf-text-secondary)]">
                No product data rows were found in this spreadsheet.
              </div>
            ) : (
              <div className="max-h-64 overflow-auto rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-card)]">
                <table className="w-full border-collapse text-left text-[12px]">
                  <thead className="sticky top-0 z-10 border-b border-[var(--wf-border)] bg-[var(--wf-bg-sidebar)] text-[11px] font-semibold uppercase tracking-wide text-[var(--wf-text-secondary)]">
                    <tr>
                      <th className="w-[56px] px-3 py-2">Row</th>
                      {hasMultipleSheets ? <th className="px-3 py-2">Sheet</th> : null}
                      <th className="px-3 py-2">Product Name</th>
                      <th className="px-3 py-2 text-right whitespace-nowrap">Weight</th>
                      <th className="px-3 py-2 text-right whitespace-nowrap">Qty/Box</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--wf-border)]">
                    {previewRows.map((row) => {
                      const badge = ROW_STATUS_BADGES[row.status] || ROW_STATUS_BADGES.invalid
                      return (
                        <tr
                          key={`${row.sheetIndex ?? 0}-${row.rowNumber}-${row.product_name}-${row.status}`}
                        >
                          <td className="px-3 py-2 tabular-nums text-[var(--wf-text-secondary)]">
                            {row.rowNumber}
                          </td>
                          {hasMultipleSheets ? (
                            <td className="px-3 py-2 whitespace-nowrap text-[var(--wf-text-secondary)]">
                              {row.sheetName || '—'}
                            </td>
                          ) : null}
                          <td className="px-3 py-2 font-medium text-[var(--wf-text-primary)]">
                            {row.product_name || '—'}
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums text-[var(--wf-text-secondary)]">
                            {typeof row.weight === 'number'
                              ? `${row.weight} kg`
                              : row.weight || '—'}
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums text-[var(--wf-text-secondary)]">
                            {typeof row.qty === 'number'
                              ? `${row.qty} pcs`
                              : row.qty || '—'}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex flex-col gap-0.5">
                              <span
                                className={`inline-flex w-fit items-center rounded px-1.5 py-0.5 text-[11px] font-medium ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                              {row.status === 'invalid' && row.error ? (
                                <span className="text-[11px] text-[var(--wf-danger)]">
                                  {row.error}
                                </span>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--wf-border)] pt-3">
          <Button
            variant="secondary"
            onClick={handleClose}
            disabled={parsing || importing}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleImport}
            disabled={parsing || importing || rowsToImport.length === 0}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {importing
                ? 'Importing...'
                : rowsToImport.length > 0
                  ? `Import ${rowsToImport.length} ${rowsToImport.length === 1 ? 'Product' : 'Products'}`
                  : 'Import Products'}
            </span>
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

export function ProductImportDialog({ open, onClose, onImported }) {
  if (!open) return null
  return <ProductImportDialogContent onClose={onClose} onImported={onImported} />
}
