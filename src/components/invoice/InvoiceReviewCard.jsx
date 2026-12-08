import { AlertTriangle, CheckCircle2, FileText, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '../common/Button'
import { SearchableSelect } from '../common/SearchableSelect'

const REVIEW_STATUS_BADGES = {
  alias: {
    label: 'Saved Alias',
    className: 'bg-[var(--wf-success-bg)] text-[var(--wf-success)]',
  },
  partial: {
    label: 'Verify match',
    className: 'bg-[var(--wf-blue-bg)] text-[var(--wf-blue)]',
  },
  ambiguous: {
    label: 'Ambiguous',
    className: 'bg-[var(--wf-danger-bg)] text-[var(--wf-danger)]',
  },
  unmatched: {
    label: 'Unmatched',
    className: 'bg-[var(--wf-danger-bg)] text-[var(--wf-danger)]',
  },
}

function getQuantityError(quantity) {
  if (quantity === '' || quantity === null || quantity === undefined) {
    return 'Required'
  }

  const trimmed = String(quantity).trim()
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return 'Whole # ≥ 1'
  }

  const parsed = Number(trimmed)
  if (!Number.isInteger(parsed) || parsed < 1) {
    return 'Must be ≥ 1'
  }

  return ''
}

export function InvoiceReviewCard({
  review,
  products = [],
  onUpdateItem,
  onAddManualItem,
  onRemoveItem,
  onConfirm,
  onCancel,
  submitting = false,
}) {
  const [showRawText, setShowRawText] = useState(false)

  const productsById = useMemo(() => {
    const map = new Map()
    for (const product of products) {
      if (product && product.id !== undefined && product.id !== null) {
        map.set(Number(product.id), product)
      }
    }
    return map
  }, [products])

  const productOptions = useMemo(
    () =>
      products.map((product) => ({
        value: String(product.id),
        label: product.product_name,
        meta: `${product.weight} kg · ${product.qty} pcs/box`,
      })),
    [products],
  )

  const reviewItems = review?.items
  const items = useMemo(
    () => (Array.isArray(reviewItems) ? reviewItems : []),
    [reviewItems],
  )

  const rowStates = useMemo(
    () =>
      items.map((item) => {
        const matchedProduct =
          item?.matchedProductId !== null && item?.matchedProductId !== undefined
            ? productsById.get(Number(item.matchedProductId)) || null
            : null
        const qtyError = getQuantityError(item?.quantity)
        const hasValidMatch = Boolean(matchedProduct)
        return {
          item,
          matchedProduct,
          qtyError,
          hasValidMatch,
          rowValid: hasValidMatch && !qtyError,
        }
      }),
    [items, productsById],
  )

  const allValid = items.length > 0 && rowStates.every((entry) => entry.rowValid)
  const issueCount = rowStates.filter((entry) => !entry.rowValid).length

  const totalPieces = useMemo(
    () =>
      rowStates.reduce((sum, entry) => {
        if (entry.qtyError) return sum
        return sum + Number(entry.item.quantity)
      }, 0),
    [rowStates],
  )

  const handleProductChange = (item, selectedValue) => {
    if (!selectedValue) {
      onUpdateItem(item.id, {
        matchedProductId: null,
        matchedProduct: null,
        status: 'unmatched',
        matchType: item.matchType === 'manual' ? 'manual' : 'unmatched',
        needsConfirmation: true,
      })
      return
    }

    const selectedProduct = productsById.get(Number(selectedValue)) || null
    onUpdateItem(item.id, {
      matchedProductId: selectedProduct ? selectedProduct.id : null,
      matchedProduct: selectedProduct,
      status: selectedProduct ? 'matched' : 'unmatched',
      matchType: 'manual',
      needsConfirmation: false,
    })
  }

  return (
    <div className="rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-card)] shadow-sm">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--wf-border)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--wf-blue-bg)] text-[var(--wf-blue)]">
            <FileText className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[14px] font-semibold text-[var(--wf-text-primary)]">
              {review?.fileName || 'Invoice Products'}
            </h3>
            <p className="text-[12px] text-[var(--wf-text-secondary)]">
              {items.length} {items.length === 1 ? 'product' : 'products'} · {totalPieces} pcs
            </p>
          </div>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium ${
            allValid
              ? 'bg-[var(--wf-success-bg)] text-[var(--wf-success)]'
              : 'bg-[var(--wf-danger-bg)] text-[var(--wf-danger)]'
          }`}
        >
          {allValid ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Ready to calculate</span>
            </>
          ) : (
            <>
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {items.length === 0
                  ? 'No products found'
                  : `${issueCount} ${issueCount === 1 ? 'item needs' : 'items need'} matching`}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Empty Product Catalog Notice */}
      {products.length === 0 ? (
        <div className="mx-4 mt-3 flex items-start gap-2 rounded-md border border-[var(--wf-danger)]/30 bg-[var(--wf-danger-bg)] px-3 py-2 text-[12px] text-[var(--wf-danger)]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            No products saved yet. Add your products (Name, Weight, Qty/Box) on the{' '}
            <span className="font-semibold">Products</span> page first.
          </span>
        </div>
      ) : null}

      {/* Clean Product Details Table */}
      <div className="overflow-x-auto px-4 pt-3">
        {items.length === 0 ? (
          <div className="rounded-md border border-dashed border-[var(--wf-border)] bg-[var(--wf-bg-primary)] px-4 py-6 text-center text-[13px] text-[var(--wf-text-secondary)]">
            No product lines detected. Click{' '}
            <span className="font-medium text-[var(--wf-text-primary)]">+ Add Row</span> below to
            enter items manually.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--wf-border)] text-[11px] font-semibold uppercase tracking-wide text-[var(--wf-text-secondary)]">
                <th className="min-w-[150px] py-2 pr-3">Product Name</th>
                <th className="w-[96px] min-w-[96px] px-2 py-2 whitespace-nowrap">Pcs / Qty</th>
                <th className="min-w-[220px] px-2 py-2">Saved Product</th>
                <th className="w-[96px] px-2 py-2 text-right whitespace-nowrap">Weight / Box</th>
                <th className="w-[88px] px-2 py-2 text-right whitespace-nowrap">Qty / Box</th>
                <th className="relative w-[40px] py-2 pl-2 text-right">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--wf-border)]">
              {rowStates.map(({ item, matchedProduct, qtyError, hasValidMatch }) => {
                const statusBadge = REVIEW_STATUS_BADGES[item.matchType] || null
                const isManual = item.matchType === 'manual'

                return (
                  <tr key={item.id} className="align-middle">
                    {/* Product Name */}
                    <td className="py-2 pr-3">
                      {isManual ? (
                        <input
                          type="text"
                          value={item.productName ?? ''}
                          onChange={(event) =>
                            onUpdateItem(item.id, { productName: event.target.value })
                          }
                          disabled={submitting}
                          placeholder="Enter product name..."
                          aria-label="Product name"
                          className="h-8 w-full min-w-[160px] rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-primary)] px-2.5 text-[13px] text-[var(--wf-text-primary)] placeholder:text-[var(--wf-text-secondary)]/70 focus:border-[var(--wf-blue)] focus:bg-[var(--wf-bg-card)] focus:outline-none focus:ring-2 focus:ring-[var(--wf-blue)]/20 disabled:opacity-60"
                        />
                      ) : (
                        <div className="min-w-[150px] max-w-[230px] font-medium text-[var(--wf-text-primary)]">
                          {item.productName || '—'}
                        </div>
                      )}
                    </td>

                    {/* Invoice Qty (pcs) */}
                    <td className="w-[96px] min-w-[96px] px-2 py-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        step="1"
                        value={item.quantity ?? ''}
                        onChange={(event) =>
                          onUpdateItem(item.id, { quantity: event.target.value })
                        }
                        disabled={submitting}
                        placeholder="Qty"
                        aria-label={`Quantity for ${item.productName || 'item'}`}
                        className={`h-8 w-[84px] min-w-[84px] rounded-md border bg-[var(--wf-bg-primary)] px-2.5 text-center text-[13px] font-medium tabular-nums text-[var(--wf-text-primary)] [appearance:textfield] focus:bg-[var(--wf-bg-card)] focus:outline-none focus:ring-2 disabled:opacity-60 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
                          qtyError
                            ? 'border-[var(--wf-danger)] focus:border-[var(--wf-danger)] focus:ring-[var(--wf-danger)]/20'
                            : 'border-[var(--wf-border)] focus:border-[var(--wf-blue)] focus:ring-[var(--wf-blue)]/20'
                        }`}
                      />
                      {qtyError ? (
                        <p className="mt-0.5 text-[11px] text-[var(--wf-danger)]">{qtyError}</p>
                      ) : null}
                    </td>

                    {/* Saved Product Searchable Combobox */}
                    <td className="px-2 py-2">
                      <div className="flex items-center gap-2">
                        <div className="w-[220px] min-w-[190px] flex-1">
                          <SearchableSelect
                            value={matchedProduct ? String(matchedProduct.id) : ''}
                            options={productOptions}
                            suggestedIds={(item.candidates || []).map((c) => c.productId)}
                            onChange={(nextValue) => handleProductChange(item, nextValue)}
                            disabled={products.length === 0 || submitting}
                            error={!hasValidMatch}
                            placeholder="-- Select product --"
                            searchPlaceholder="Search saved products..."
                            ariaLabel={`Saved product for ${item.productName || 'item'}`}
                          />
                        </div>
                        {statusBadge ? (
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${statusBadge.className}`}
                          >
                            {statusBadge.label}
                          </span>
                        ) : null}
                      </div>
                    </td>

                    {/* Weight / Box */}
                    <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums text-[var(--wf-text-secondary)]">
                      {matchedProduct ? `${matchedProduct.weight} kg` : '—'}
                    </td>

                    {/* Qty / Box */}
                    <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums text-[var(--wf-text-secondary)]">
                      {matchedProduct ? `${matchedProduct.qty} pcs` : '—'}
                    </td>

                    {/* Remove Row */}
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        disabled={submitting}
                        title="Remove row"
                        aria-label={`Remove ${item.productName || 'row'}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--wf-text-secondary)] transition-colors hover:bg-[var(--wf-danger-bg)] hover:text-[var(--wf-danger)] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Collapsible Raw Text (only when toggled) */}
      {showRawText ? (
        <div className="px-4 pt-3">
          <pre className="max-h-44 overflow-auto rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-primary)] p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-[var(--wf-text-secondary)]">
            {review?.rawText || 'No text extracted.'}
          </pre>
        </div>
      ) : null}

      {/* Footer Actions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--wf-border)] bg-[var(--wf-bg-primary)]/60 px-4 py-3">
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={onAddManualItem}
            disabled={submitting}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Row</span>
          </Button>
          <button
            type="button"
            onClick={() => setShowRawText((prev) => !prev)}
            className="text-[12px] text-[var(--wf-text-secondary)] hover:text-[var(--wf-text-primary)]"
          >
            {showRawText ? 'Hide PDF text' : 'View PDF text'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={onConfirm}
            disabled={!allValid || submitting}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{submitting ? 'Calculating...' : 'Calculate Weight'}</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
