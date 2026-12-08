/**
 * Round a calculated weight cleanly to 2 decimal places to avoid IEEE-754 float artifacts
 * (e.g. 3 * 0.3 => 0.9 instead of 0.8999999999999999, 48 / 72 * 8 => 5.33).
 */
export function roundWeight(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('Weight value must be a finite number.')
  }
  const offset = value >= 0 ? 1e-9 : -1e-9
  const rounded = Math.round(value * 100 + offset) / 100
  return rounded === 0 ? 0 : rounded
}

function parsePositiveInteger(value, errorMessage) {
  if (typeof value === 'number') {
    if (!Number.isInteger(value) || value < 1) {
      throw new Error(errorMessage)
    }
    return value
  }

  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!/^\d+$/.test(trimmed)) {
      throw new Error(errorMessage)
    }
    const parsed = Number(trimmed)
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new Error(errorMessage)
    }
    return parsed
  }

  throw new Error(errorMessage)
}

function parsePositiveFiniteNumber(value, errorMessage) {
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new Error(errorMessage)
  }
  if (typeof value === 'string' && value.trim() === '') {
    throw new Error(errorMessage)
  }
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(errorMessage)
  }
  return parsed
}

function validateProduct(product) {
  if (!product || typeof product !== 'object') {
    throw new Error('Matched product is required for calculation.')
  }

  if (typeof product.product_name !== 'string' || !product.product_name.trim()) {
    throw new Error('Product name is required for calculation.')
  }

  const productName = product.product_name.trim()
  const weight = parsePositiveFiniteNumber(
    product.weight,
    `Invalid box weight for product "${productName}". Expected a positive number.`,
  )
  const qty = parsePositiveInteger(
    product.qty,
    `Invalid box quantity for product "${productName}". Expected a positive integer.`,
  )

  return {
    id: product.id ?? null,
    product_name: productName,
    weight,
    qty,
  }
}

/**
 * Calculate required boxes and total weight for a single matched product line.
 */
export function calculateProductLine({ product, invoiceQuantity, extractedName } = {}) {
  const validProduct = validateProduct(product)
  const validQuantity = parsePositiveInteger(
    invoiceQuantity,
    `Invalid invoice quantity for "${validProduct.product_name}". Expected a positive whole number.`,
  )

  const requiredBoxes = Math.ceil(validQuantity / validProduct.qty)
  const totalWeight = roundWeight((validQuantity / validProduct.qty) * validProduct.weight)
  const normalizedExtractedName =
    typeof extractedName === 'string' && extractedName.trim()
      ? extractedName.trim()
      : validProduct.product_name

  return {
    product_id: validProduct.id,
    product_name: validProduct.product_name,
    extracted_name: normalizedExtractedName,
    invoice_qty: validQuantity,
    box_qty: validProduct.qty,
    required_boxes: requiredBoxes,
    box_weight: validProduct.weight,
    total_weight: totalWeight,
  }
}

/**
 * Calculate line items and grand totals across all reviewed invoice rows.
 */
export function calculateInvoiceTotals(reviewedRows) {
  if (!Array.isArray(reviewedRows) || reviewedRows.length === 0) {
    throw new Error('At least one product row is required for calculation.')
  }

  const items = reviewedRows.map((row) => {
    if (!row || typeof row !== 'object') {
      throw new Error('Each calculation row must be an object.')
    }

    const product = row.product ?? row.matchedProduct
    const invoiceQuantity = row.quantity !== undefined ? row.quantity : row.invoice_qty
    const extractedName = row.extractedName ?? row.extracted_name ?? row.productName

    return calculateProductLine({
      product,
      invoiceQuantity,
      extractedName,
    })
  })

  let totalPieces = 0
  let totalBoxes = 0
  let rawTotalWeight = 0

  for (const item of items) {
    totalPieces += item.invoice_qty
    totalBoxes += item.required_boxes
    rawTotalWeight += item.total_weight
  }

  return {
    items,
    total_pieces: totalPieces,
    total_boxes: totalBoxes,
    total_weight: roundWeight(rawTotalWeight),
  }
}
