import { AlertCircle } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../common/Button'
import { Dialog } from '../common/Dialog'
import { Input } from '../common/Input'

function ProductFormDialogContent({ onClose, onSubmit, product }) {
  const isEdit = Boolean(product)
  const [productName, setProductName] = useState(product?.product_name ?? '')
  const [weight, setWeight] = useState(
    product?.weight !== undefined && product?.weight !== null ? String(product.weight) : '',
  )
  const [qty, setQty] = useState(
    product?.qty !== undefined && product?.qty !== null ? String(product.qty) : '',
  )
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleClose = () => {
    if (submitting) return
    onClose()
  }

  const validate = () => {
    const errors = {}
    const normalizedName = productName.trim().replace(/\s+/g, ' ')

    if (!normalizedName) {
      errors.product_name = 'Product name is required.'
    }

    const weightTrimmed = weight.trim()
    const parsedWeight = Number(weightTrimmed)
    if (!weightTrimmed || !Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      errors.weight = 'Weight per box must be a positive number greater than 0.'
    }

    const qtyTrimmed = qty.trim()
    const parsedQty = Number(qtyTrimmed)
    if (!qtyTrimmed || !Number.isInteger(parsedQty) || parsedQty < 1) {
      errors.qty = 'Quantity per box must be a whole number of at least 1.'
    }

    return {
      errors,
      payload: {
        product_name: normalizedName,
        weight: parsedWeight,
        qty: parsedQty,
      },
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return

    const { errors, payload } = validate()
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setSubmitError('')
      return
    }

    setFieldErrors({})
    setSubmitError('')
    setSubmitting(true)

    try {
      const result = await onSubmit(payload)
      if (result && result.ok === false) {
        setSubmitError(result.error || 'Failed to save product.')
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Failed to save product.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open
      onClose={handleClose}
      title={isEdit ? 'Edit Product' : 'Add Product'}
      description={
        isEdit
          ? 'Update the product name, weight per box, and quantity per box.'
          : 'Add a product with its box weight and piece count.'
      }
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-[var(--wf-danger)]/30 bg-[var(--wf-danger-bg)] px-3 py-2.5 text-[13px] text-[var(--wf-danger)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        ) : null}

        <Input
          id="product-name"
          label="Product Name"
          type="text"
          value={productName}
          onChange={(event) => {
            setProductName(event.target.value)
            if (fieldErrors.product_name) {
              setFieldErrors((prev) => ({ ...prev, product_name: undefined }))
            }
            if (submitError) setSubmitError('')
          }}
          placeholder="e.g., Face Wash 100ml"
          error={fieldErrors.product_name}
          disabled={submitting}
          autoFocus
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="product-weight"
            label="Weight per Box (kg)"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            value={weight}
            onChange={(event) => {
              setWeight(event.target.value)
              if (fieldErrors.weight) {
                setFieldErrors((prev) => ({ ...prev, weight: undefined }))
              }
              if (submitError) setSubmitError('')
            }}
            placeholder="e.g., 16 or 2.5"
            error={fieldErrors.weight}
            disabled={submitting}
          />

          <Input
            id="product-qty"
            label="Quantity per Box (pcs)"
            type="number"
            inputMode="numeric"
            step="1"
            min="1"
            value={qty}
            onChange={(event) => {
              setQty(event.target.value)
              if (fieldErrors.qty) {
                setFieldErrors((prev) => ({ ...prev, qty: undefined }))
              }
              if (submitError) setSubmitError('')
            }}
            placeholder="e.g., 72"
            error={fieldErrors.qty}
            disabled={submitting}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Product'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

export function ProductFormDialog({ open, onClose, onSubmit, product = null }) {
  if (!open) return null

  return (
    <ProductFormDialogContent
      key={product?.id ?? 'new'}
      onClose={onClose}
      onSubmit={onSubmit}
      product={product}
    />
  )
}
