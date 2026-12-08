import { CheckCircle2, FileText } from 'lucide-react'

function formatCalculationDate(value) {
  if (!value) return ''

  const raw = String(value).trim()
  if (!raw) return ''

  // SQLite CURRENT_TIMESTAMP produces "YYYY-MM-DD HH:MM:SS" in UTC.
  const isoCandidate = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)
    ? `${raw.replace(' ', 'T')}Z`
    : raw

  const parsed = new Date(isoCandidate)
  if (Number.isNaN(parsed.getTime())) {
    return raw
  }

  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function CalculationResultCard({ calculation }) {
  if (!calculation) return null

  const items = Array.isArray(calculation.items) ? calculation.items : []
  const formattedDate = formatCalculationDate(calculation.calculation_date)

  return (
    <div className="rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-primary)]/60 p-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--wf-border)] pb-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--wf-success-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--wf-success)]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>Calculation completed</span>
          </span>
          {calculation.invoice_filename ? (
            <div className="flex min-w-0 items-center gap-1.5 text-[12px] font-medium text-[var(--wf-text-primary)]">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--wf-blue)]" />
              <span className="truncate">{calculation.invoice_filename}</span>
            </div>
          ) : null}
        </div>
        {formattedDate ? (
          <span className="text-[11px] text-[var(--wf-text-secondary)]">
            {formattedDate}
          </span>
        ) : null}
      </div>

      {/* Summary Metric Tiles */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-card)] px-3 py-2">
          <div className="text-[11px] font-medium uppercase tracking-wide text-[var(--wf-text-secondary)]">
            Total Pieces
          </div>
          <div className="mt-0.5 text-[16px] font-semibold tabular-nums text-[var(--wf-text-primary)]">
            {calculation.total_pieces} pcs
          </div>
        </div>

        <div className="rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-card)] px-3 py-2">
          <div className="text-[11px] font-medium uppercase tracking-wide text-[var(--wf-text-secondary)]">
            Total Boxes
          </div>
          <div className="mt-0.5 text-[16px] font-semibold tabular-nums text-[var(--wf-text-primary)]">
            {calculation.total_boxes}
          </div>
        </div>

        <div className="rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-card)] px-3 py-2">
          <div className="text-[11px] font-medium uppercase tracking-wide text-[var(--wf-text-secondary)]">
            Total Weight
          </div>
          <div className="mt-0.5 text-[16px] font-semibold tabular-nums text-[var(--wf-blue)]">
            {calculation.total_weight} kg
          </div>
        </div>
      </div>

      {/* Line-Item Breakdown Table */}
      <div className="mt-3 overflow-x-auto rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-card)]">
        <table className="w-full border-collapse text-left text-[12px]">
          <thead>
            <tr className="border-b border-[var(--wf-border)] bg-[var(--wf-bg-sidebar)]/60 text-[11px] font-semibold uppercase tracking-wide text-[var(--wf-text-secondary)]">
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2 text-right whitespace-nowrap">Invoice Qty</th>
              <th className="px-3 py-2 text-right whitespace-nowrap">Box Qty</th>
              <th className="px-3 py-2 text-right whitespace-nowrap">Boxes</th>
              <th className="px-3 py-2 text-right whitespace-nowrap">Box Weight</th>
              <th className="px-3 py-2 text-right whitespace-nowrap">Total Weight</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--wf-border)]">
            {items.map((item, index) => (
              <tr key={item.id ?? `${item.product_name}-${index}`}>
                <td className="px-3 py-2 font-medium text-[var(--wf-text-primary)]">
                  {item.product_name}
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums text-[var(--wf-text-secondary)]">
                  {item.invoice_qty} pcs
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums text-[var(--wf-text-secondary)]">
                  {item.box_qty} pcs
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums font-medium text-[var(--wf-text-primary)]">
                  {item.required_boxes}
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums text-[var(--wf-text-secondary)]">
                  {item.box_weight} kg
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums font-medium text-[var(--wf-text-primary)]">
                  {item.total_weight} kg
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-[var(--wf-border)] bg-[var(--wf-bg-sidebar)]/80 font-semibold text-[var(--wf-text-primary)]">
              <td className="px-3 py-2">Grand Total</td>
              <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                {calculation.total_pieces} pcs
              </td>
              <td className="px-3 py-2 text-right whitespace-nowrap text-[var(--wf-text-secondary)]">
                —
              </td>
              <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                {calculation.total_boxes}
              </td>
              <td className="px-3 py-2 text-right whitespace-nowrap text-[var(--wf-text-secondary)]">
                —
              </td>
              <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums text-[var(--wf-blue)]">
                {calculation.total_weight} kg
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
