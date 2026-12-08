import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Info,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '../components/common/Button'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { EmptyState } from '../components/common/EmptyState'
import { LoadingIndicator } from '../components/common/LoadingIndicator'
import { Table } from '../components/common/Table'
import { ProductFormDialog } from '../components/products/ProductFormDialog'
import { ProductImportDialog } from '../components/products/ProductImportDialog'
import { useToast } from '../hooks/useToast'

export function ProductsPage() {
  const { showToast } = useToast()
  const hasProductsBridge =
    typeof window !== 'undefined' && Boolean(window.weightflow?.products)

  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(hasProductsBridge)
  const [loadError, setLoadError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [deletingProduct, setDeletingProduct] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  const [aliases, setAliases] = useState([])
  const [aliasesLoading, setAliasesLoading] = useState(hasProductsBridge)
  const [aliasesExpanded, setAliasesExpanded] = useState(false)
  const [deletingAliasId, setDeletingAliasId] = useState(null)

  const requestIdRef = useRef(0)
  const aliasRequestIdRef = useRef(0)

  const fetchProducts = useCallback(
    async (query) => {
      const api = window.weightflow?.products
      if (!api) return

      const requestId = ++requestIdRef.current
      setLoading(true)
      setLoadError('')

      try {
        const trimmed = query.trim()
        const response = trimmed ? await api.search(trimmed) : await api.list()
        if (requestId !== requestIdRef.current) return

        if (response?.ok) {
          setProducts(Array.isArray(response.data) ? response.data : [])
        } else {
          const message = response?.error || 'Failed to load products.'
          setLoadError(message)
          showToast({ message, type: 'error' })
        }
      } catch (error) {
        if (requestId !== requestIdRef.current) return
        const message =
          error instanceof Error ? error.message : 'Failed to load products.'
        setLoadError(message)
        showToast({ message, type: 'error' })
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false)
        }
      }
    },
    [showToast],
  )

  const fetchAliases = useCallback(async () => {
    const api = window.weightflow?.products
    if (!api?.listAliases) {
      setAliases([])
      setAliasesLoading(false)
      return
    }

    const requestId = ++aliasRequestIdRef.current
    setAliasesLoading(true)

    try {
      const response = await api.listAliases()
      if (requestId !== aliasRequestIdRef.current) return

      if (response?.ok) {
        setAliases(Array.isArray(response.data) ? response.data : [])
      }
    } catch {
      if (requestId === aliasRequestIdRef.current) {
        setAliases([])
      }
    } finally {
      if (requestId === aliasRequestIdRef.current) {
        setAliasesLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (!hasProductsBridge) {
      return undefined
    }

    const timer = setTimeout(() => {
      fetchAliases()
    }, 0)

    return () => clearTimeout(timer)
  }, [hasProductsBridge, fetchAliases])

  useEffect(() => {
    if (!hasProductsBridge) {
      return undefined
    }

    const delay = searchQuery.trim() ? 180 : 0
    const timer = setTimeout(() => {
      fetchProducts(searchQuery)
    }, delay)

    return () => clearTimeout(timer)
  }, [hasProductsBridge, searchQuery, fetchProducts])

  const handleOpenAdd = () => {
    setEditingProduct(null)
    setFormOpen(true)
  }

  const handleOpenEdit = (product) => {
    setEditingProduct(product)
    setFormOpen(true)
  }

  const handleCloseForm = () => {
    setFormOpen(false)
    setEditingProduct(null)
  }

  const handleFormSubmit = async (payload) => {
    const api = window.weightflow?.products
    if (!api) {
      const message = 'Electron product bridge is not available.'
      showToast({ message, type: 'error' })
      return { ok: false, error: message }
    }

    try {
      const response = editingProduct
        ? await api.update(editingProduct.id, payload)
        : await api.create(payload)

      if (!response?.ok) {
        const message = response?.error || 'Failed to save product.'
        showToast({ message, type: 'error' })
        return { ok: false, error: message }
      }

      const savedName = response.data?.product_name || payload.product_name
      showToast({
        message: editingProduct
          ? `Updated "${savedName}".`
          : `Added "${savedName}".`,
        type: 'success',
      })
      handleCloseForm()
      await Promise.all([fetchProducts(searchQuery), fetchAliases()])
      return { ok: true }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to save product.'
      showToast({ message, type: 'error' })
      return { ok: false, error: message }
    }
  }

  const handleConfirmDelete = async () => {
    const target = deletingProduct
    const api = window.weightflow?.products
    if (!target || !api) return

    setDeletingId(target.id)
    try {
      const response = await api.delete(target.id)
      if (!response?.ok) {
        showToast({
          message: response?.error || 'Failed to delete product.',
          type: 'error',
        })
        return
      }
      showToast({
        message: `Deleted "${target.product_name}".`,
        type: 'success',
      })
      await Promise.all([fetchProducts(searchQuery), fetchAliases()])
    } catch (error) {
      showToast({
        message:
          error instanceof Error ? error.message : 'Failed to delete product.',
        type: 'error',
      })
    } finally {
      setDeletingId(null)
    }
  }

  const handleDeleteAlias = async (alias) => {
    const api = window.weightflow?.products
    if (!api?.deleteAlias || deletingAliasId === alias.id) return

    setDeletingAliasId(alias.id)
    try {
      const response = await api.deleteAlias(alias.id)
      if (!response?.ok) {
        showToast({
          message: response?.error || 'Failed to delete alias.',
          type: 'error',
        })
        return
      }
      setAliases((prev) => prev.filter((item) => item.id !== alias.id))
      showToast({
        message: `Removed alias "${alias.alias_raw}".`,
        type: 'success',
      })
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : 'Failed to delete alias.',
        type: 'error',
      })
    } finally {
      setDeletingAliasId(null)
    }
  }

  const handleImported = async () => {
    await Promise.all([fetchProducts(searchQuery), fetchAliases()])
  }

  const columns = [
    {
      key: 'product_name',
      header: 'Product',
      render: (row) => (
        <span className="font-medium text-[var(--wf-text-primary)]">
          {row.product_name}
        </span>
      ),
    },
    {
      key: 'weight',
      header: 'Weight',
      align: 'right',
      render: (row) => `${row.weight} kg`,
    },
    {
      key: 'qty',
      header: 'Qty',
      align: 'right',
      render: (row) => `${row.qty} pcs`,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => handleOpenEdit(row)}
            disabled={deletingId === row.id}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--wf-text-secondary)] transition-colors hover:bg-[var(--wf-bg-hover)]/70 hover:text-[var(--wf-text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
            title={`Edit ${row.product_name}`}
            aria-label={`Edit ${row.product_name}`}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeletingProduct(row)}
            disabled={deletingId === row.id}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--wf-text-secondary)] transition-colors hover:bg-[var(--wf-danger-bg)] hover:text-[var(--wf-danger)] disabled:cursor-not-allowed disabled:opacity-50"
            title={`Delete ${row.product_name}`}
            aria-label={`Delete ${row.product_name}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ]

  const hasSearch = searchQuery.trim().length > 0

  return (
    <div className="h-full overflow-y-auto px-6 py-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[22px] font-semibold tracking-tight text-[var(--wf-text-primary)]">
              Product Master
            </h2>
            <p className="mt-1 text-[13px] text-[var(--wf-text-secondary)]">
              Store product packaging specifications (Name, Weight per Box, and Quantity per Box).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => setImportOpen(true)}
              disabled={!hasProductsBridge}
            >
              <Upload className="h-4 w-4" />
              <span>Import Excel / CSV</span>
            </Button>
            <Button
              variant="primary"
              onClick={handleOpenAdd}
              disabled={!hasProductsBridge}
            >
              <Plus className="h-4 w-4" />
              <span>Add Product</span>
            </Button>
          </div>
        </div>

        {!hasProductsBridge ? (
          <div className="rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-card)] p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--wf-blue-bg)] text-[var(--wf-blue)]">
                <Info className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-[15px] font-semibold text-[var(--wf-text-primary)]">
                  Desktop App Mode Required
                </h3>
                <p className="mt-1 text-[13px] text-[var(--wf-text-secondary)]">
                  Product catalog storage is only available inside the WeightFlow desktop
                  application. Open the installed WeightFlow app to view, search, import, add,
                  edit, and delete saved products.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--wf-text-secondary)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search products by name..."
                  aria-label="Search products"
                  className="h-9 w-full rounded-md border border-[var(--wf-border)] bg-[var(--wf-bg-card)] pr-8 pl-9 text-[13px] text-[var(--wf-text-primary)] placeholder:text-[var(--wf-text-secondary)]/70 focus:border-[var(--wf-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--wf-blue)]/20"
                />
                {hasSearch ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[var(--wf-text-secondary)] hover:bg-[var(--wf-bg-hover)]/60 hover:text-[var(--wf-text-primary)]"
                    aria-label="Clear search"
                    title="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              {!loading && !loadError ? (
                <span className="text-[12px] text-[var(--wf-text-secondary)]">
                  {products.length} {products.length === 1 ? 'product' : 'products'}
                  {hasSearch ? ' found' : ''}
                </span>
              ) : null}
            </div>

            {loadError ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--wf-danger)]/30 bg-[var(--wf-danger-bg)] px-4 py-3 text-[13px] text-[var(--wf-danger)]">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{loadError}</span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => fetchProducts(searchQuery)}
                >
                  Retry
                </Button>
              </div>
            ) : null}

            {loading ? (
              <div className="flex items-center justify-center rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-card)] py-12">
                <LoadingIndicator label="Loading products..." />
              </div>
            ) : products.length > 0 ? (
              <Table columns={columns} data={products} />
            ) : !loadError ? (
              hasSearch ? (
                <EmptyState
                  icon={Search}
                  title="No products match your search"
                  description={`No products matched "${searchQuery.trim()}". Try another keyword or clear the search filter.`}
                  action={
                    <Button variant="secondary" onClick={() => setSearchQuery('')}>
                      Clear Search
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={Package}
                  title="No products yet — Add your first product"
                  description="Add a product with its weight per box (kg) and quantity per box (pcs) to build your catalog."
                  action={
                    <Button variant="primary" onClick={handleOpenAdd}>
                      <Plus className="h-4 w-4" />
                      <span>Add Product</span>
                    </Button>
                  }
                />
              )
            ) : null}

            {/* Collapsible Saved Invoice Aliases */}
            <div className="rounded-lg border border-[var(--wf-border)] bg-[var(--wf-bg-card)]">
              <button
                type="button"
                onClick={() => setAliasesExpanded((prev) => !prev)}
                aria-expanded={aliasesExpanded}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--wf-bg-hover)]/40"
              >
                <div className="flex items-center gap-2">
                  {aliasesExpanded ? (
                    <ChevronDown className="h-4 w-4 text-[var(--wf-text-secondary)]" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-[var(--wf-text-secondary)]" />
                  )}
                  <span className="text-[13px] font-semibold text-[var(--wf-text-primary)]">
                    Saved Invoice Aliases ({aliases.length})
                  </span>
                </div>
                <span className="text-[12px] text-[var(--wf-text-secondary)]">
                  {aliasesExpanded ? 'Hide' : 'Show'}
                </span>
              </button>

              {aliasesExpanded ? (
                <div className="border-t border-[var(--wf-border)]">
                  {aliasesLoading ? (
                    <div className="px-4 py-4">
                      <LoadingIndicator label="Loading aliases..." size="sm" />
                    </div>
                  ) : aliases.length === 0 ? (
                    <p className="px-4 py-3 text-[12px] text-[var(--wf-text-secondary)]">
                      No saved invoice aliases yet. Abbreviated invoice names matched during
                      review are automatically remembered here.
                    </p>
                  ) : (
                    <div className="max-h-64 overflow-y-auto">
                      <table className="w-full border-collapse text-left text-[12px]">
                        <thead>
                          <tr className="border-b border-[var(--wf-border)] bg-[var(--wf-bg-sidebar)] text-[11px] font-semibold uppercase tracking-wide text-[var(--wf-text-secondary)]">
                            <th className="px-4 py-2">Invoice Alias</th>
                            <th className="px-4 py-2">Mapped Product</th>
                            <th className="relative w-[56px] px-4 py-2 text-right">
                              <span className="sr-only">Delete</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--wf-border)]">
                          {aliases.map((alias) => (
                            <tr key={alias.id} className="align-middle">
                              <td className="px-4 py-2 font-medium text-[var(--wf-text-primary)]">
                                {alias.alias_raw}
                              </td>
                              <td className="px-4 py-2 text-[var(--wf-text-secondary)]">
                                {alias.product_name}
                              </td>
                              <td className="px-4 py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAlias(alias)}
                                  disabled={deletingAliasId === alias.id}
                                  title={`Remove alias ${alias.alias_raw}`}
                                  aria-label={`Remove alias ${alias.alias_raw}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--wf-text-secondary)] transition-colors hover:bg-[var(--wf-danger-bg)] hover:text-[var(--wf-danger)] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>

      <ProductFormDialog
        open={formOpen}
        onClose={handleCloseForm}
        onSubmit={handleFormSubmit}
        product={editingProduct}
      />

      <ProductImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={handleImported}
      />

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Product"
        message={
          deletingProduct
            ? `Are you sure you want to delete "${deletingProduct.product_name}"? This action cannot be undone.`
            : 'Are you sure you want to delete this product?'
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
      />
    </div>
  )
}
