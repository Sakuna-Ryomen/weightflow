const { getDatabase, runTransaction } = require('../database/db')

const DUPLICATE_PRODUCT_ERROR = 'A product with this name already exists.'

const SIZE_UNIT_MAP = new Map([
  ['ml', 'ml'],
  ['mls', 'ml'],
  ['g', 'g'],
  ['gm', 'g'],
  ['gms', 'g'],
  ['gram', 'g'],
  ['grams', 'g'],
  ['kg', 'kg'],
  ['kgs', 'kg'],
  ['l', 'l'],
  ['ltr', 'l'],
  ['ltrs', 'l'],
  ['liter', 'l'],
  ['liters', 'l'],
  ['litre', 'l'],
  ['litres', 'l'],
])

const WORD_CANONICAL_MAP = new Map([
  ['parfume', 'perfume'],
  ['parfum', 'perfume'],
  ['perfumes', 'perfume'],
  ['deodrant', 'deodorant'],
  ['deodorants', 'deodorant'],
  ['sprays', 'spray'],
  ['creams', 'cream'],
  ['serums', 'serum'],
  ['washes', 'wash'],
  ['balms', 'balm'],
  ['scrubs', 'scrub'],
  ['waxes', 'wax'],
  ['eyeliners', 'eyeliner'],
  ['shampoos', 'shampoo'],
  ['lotions', 'lotion'],
  ['powders', 'powder'],
  ['gels', 'gel'],
  ['oils', 'oil'],
  ['soaps', 'soap'],
])

function canonicalizeToken(token) {
  if (!token) return ''
  if (WORD_CANONICAL_MAP.has(token)) {
    return WORD_CANONICAL_MAP.get(token)
  }

  if (token.length >= 5 && /^[a-z]+$/.test(token) && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1)
  }

  return token
}

/**
 * Normalize a product name or invoice alias using the exact same rules as frontend matchingService.
 */
function normalizeAliasKey(str) {
  if (typeof str !== 'string') return ''

  let cleaned = str
    .toLowerCase()
    .replace(/[-_.,/()&:+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  cleaned = cleaned.replace(
    /\b(\d+(?:\.\d+)?)\s*(mls?|gms?|grams?|kgs?|ltrs?|litres?|liters?|g|l)\b/g,
    (_m, num, unit) => `${num}${SIZE_UNIT_MAP.get(unit) || unit}`,
  )

  cleaned = cleaned.replace(
    /\b(\d+(?:\.\d+)?)(mls?|gms?|grams?|kgs?|ltrs?|litres?|liters?|g|l)\b/g,
    (_m, num, unit) => `${num}${SIZE_UNIT_MAP.get(unit) || unit}`,
  )

  const tokens = cleaned
    .split(' ')
    .filter(Boolean)
    .map(canonicalizeToken)

  return tokens.join(' ')
}

function toPlainProduct(row) {
  if (!row) return null
  return {
    id: Number(row.id),
    product_name: String(row.product_name),
    weight: Number(row.weight),
    qty: Number(row.qty),
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  }
}

function normalizeProductName(value) {
  if (typeof value !== 'string') {
    throw new Error('Product name is required.')
  }
  const normalized = value.trim().replace(/\s+/g, ' ')
  if (!normalized) {
    throw new Error('Product name is required.')
  }
  return normalized
}

function validateWeight(value) {
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new Error('Weight per box must be a positive number greater than 0.')
  }
  if (typeof value === 'string' && value.trim() === '') {
    throw new Error('Weight per box must be a positive number greater than 0.')
  }
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error('Weight per box must be a positive number greater than 0.')
  }
  return parsed
}

function validateQty(value) {
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new Error('Quantity per box must be a positive whole number (1 or greater).')
  }
  if (typeof value === 'string' && value.trim() === '') {
    throw new Error('Quantity per box must be a positive whole number (1 or greater).')
  }
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error('Quantity per box must be a positive whole number (1 or greater).')
  }
  return parsed
}

function toPlainAlias(row) {
  if (!row) return null
  return {
    id: Number(row.id),
    alias_normalized: String(row.alias_normalized),
    alias_raw: String(row.alias_raw),
    product_id: Number(row.product_id),
    product_name: String(row.product_name),
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  }
}

function validatePositiveIntId(id, errorMessage) {
  if (typeof id !== 'number' && typeof id !== 'string') {
    throw new Error(errorMessage)
  }
  if (typeof id === 'string' && id.trim() === '') {
    throw new Error(errorMessage)
  }
  const parsed = typeof id === 'number' ? id : Number(id)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(errorMessage)
  }
  return parsed
}

function validateProductId(id) {
  return validatePositiveIntId(id, 'Invalid product ID.')
}

function validateProductPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Product details are required.')
  }
  return {
    product_name: normalizeProductName(payload.product_name),
    weight: validateWeight(payload.weight),
    qty: validateQty(payload.qty),
  }
}

function isUniqueConstraintError(error) {
  if (!error) return false
  const message = String(error.message || '')
  return (
    message.includes('UNIQUE constraint failed') ||
    String(error.errstr || '').includes('constraint failed')
  )
}

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

/**
 * List all products ordered alphabetically (case-insensitive) by product_name.
 */
function listProducts() {
  const db = getDatabase()
  const rows = db
    .prepare(
      `SELECT id, product_name, weight, qty, created_at, updated_at
       FROM products
       ORDER BY product_name COLLATE NOCASE ASC`,
    )
    .all()
  return rows.map(toPlainProduct)
}

/**
 * Search products by product_name using case-insensitive LIKE matching.
 */
function searchProducts(query) {
  if (typeof query !== 'string' || !query.trim()) {
    return listProducts()
  }

  const normalizedQuery = query.trim().replace(/\s+/g, ' ')
  const pattern = `%${escapeLikePattern(normalizedQuery)}%`
  const db = getDatabase()
  const rows = db
    .prepare(
      `SELECT id, product_name, weight, qty, created_at, updated_at
       FROM products
       WHERE LOWER(product_name) LIKE LOWER(?) ESCAPE '\\'
       ORDER BY product_name COLLATE NOCASE ASC`,
    )
    .all(pattern)
  return rows.map(toPlainProduct)
}

/**
 * Create a new product with normalized name and strict validation.
 */
function createProduct(payload) {
  const { product_name, weight, qty } = validateProductPayload(payload)

  return runTransaction((db) => {
    const duplicate = db
      .prepare('SELECT id FROM products WHERE LOWER(product_name) = LOWER(?)')
      .get(product_name)
    if (duplicate) {
      throw new Error(DUPLICATE_PRODUCT_ERROR)
    }

    try {
      const result = db
        .prepare('INSERT INTO products (product_name, weight, qty) VALUES (?, ?, ?)')
        .run(product_name, weight, qty)
      const created = db
        .prepare(
          'SELECT id, product_name, weight, qty, created_at, updated_at FROM products WHERE id = ?',
        )
        .get(Number(result.lastInsertRowid))
      return toPlainProduct(created)
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new Error(DUPLICATE_PRODUCT_ERROR)
      }
      throw error
    }
  })
}

/**
 * Update an existing product by ID with normalized name and strict validation.
 */
function updateProduct(id, payload) {
  const productId = validateProductId(id)
  const { product_name, weight, qty } = validateProductPayload(payload)

  return runTransaction((db) => {
    const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(productId)
    if (!existing) {
      throw new Error('Product not found.')
    }

    const duplicate = db
      .prepare('SELECT id FROM products WHERE LOWER(product_name) = LOWER(?) AND id != ?')
      .get(product_name, productId)
    if (duplicate) {
      throw new Error(DUPLICATE_PRODUCT_ERROR)
    }

    try {
      db.prepare(
        `UPDATE products
         SET product_name = ?,
             weight = ?,
             qty = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
      ).run(product_name, weight, qty, productId)

      const updated = db
        .prepare(
          'SELECT id, product_name, weight, qty, created_at, updated_at FROM products WHERE id = ?',
        )
        .get(productId)
      return toPlainProduct(updated)
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new Error(DUPLICATE_PRODUCT_ERROR)
      }
      throw error
    }
  })
}

/**
 * Delete a product by ID.
 */
function deleteProduct(id) {
  const productId = validateProductId(id)

  return runTransaction((db) => {
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(productId)
    if (result.changes === 0) {
      throw new Error('Product not found.')
    }
    return { id: productId, deleted: true }
  })
}

/**
 * List all saved invoice-to-catalog product aliases joined with product names.
 */
function listAliases() {
  const db = getDatabase()
  const rows = db
    .prepare(
      `SELECT
         pa.id,
         pa.alias_normalized,
         pa.alias_raw,
         pa.product_id,
         p.product_name,
         pa.created_at,
         pa.updated_at
       FROM product_aliases pa
       INNER JOIN products p ON p.id = pa.product_id
       ORDER BY pa.updated_at DESC, pa.id DESC`,
    )
    .all()
  return rows.map(toPlainAlias)
}

/**
 * Upsert remembered invoice-to-catalog product aliases in a single transaction.
 */
function upsertAliases(entries) {
  if (!Array.isArray(entries)) {
    throw new Error('Alias entries must be an array.')
  }

  return runTransaction((db) => {
    const selectProduct = db.prepare('SELECT id, product_name FROM products WHERE id = ?')
    const upsertAlias = db.prepare(
      `INSERT INTO product_aliases (alias_normalized, alias_raw, product_id)
       VALUES (?, ?, ?)
       ON CONFLICT(alias_normalized) DO UPDATE SET
         alias_raw = excluded.alias_raw,
         product_id = excluded.product_id,
         updated_at = CURRENT_TIMESTAMP`,
    )

    let savedCount = 0

    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') {
        throw new Error('Each alias entry must be an object.')
      }

      const aliasRaw = typeof entry.alias_raw === 'string'
        ? entry.alias_raw.trim().replace(/\s+/g, ' ')
        : ''
      if (!aliasRaw) {
        throw new Error('Alias name is required.')
      }

      const productId = validateProductId(entry.product_id)
      const aliasSource = typeof entry.alias_normalized === 'string' && entry.alias_normalized.trim()
        ? entry.alias_normalized
        : aliasRaw
      const aliasNormalized = normalizeAliasKey(aliasSource)
      if (!aliasNormalized) {
        throw new Error('Alias name must contain valid characters.')
      }

      const product = selectProduct.get(productId)
      if (!product) {
        throw new Error('Product not found.')
      }

      if (aliasNormalized === normalizeAliasKey(String(product.product_name))) {
        continue
      }

      upsertAlias.run(aliasNormalized, aliasRaw, productId)
      savedCount += 1
    }

    return {
      savedCount,
      aliases: listAliases(),
    }
  })
}

/**
 * Delete a saved product alias by ID.
 */
function deleteAlias(id) {
  const aliasId = validatePositiveIntId(id, 'Invalid alias ID.')

  return runTransaction((db) => {
    const result = db.prepare('DELETE FROM product_aliases WHERE id = ?').run(aliasId)
    if (result.changes === 0) {
      throw new Error('Alias not found.')
    }
    return { id: aliasId, deleted: true }
  })
}

/**
 * Bulk import validated product rows into the catalog using 'skip' or 'update' duplicate handling.
 */
function bulkImportProducts(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.rows)) {
    throw new Error('Import rows must be an array.')
  }

  const duplicateMode = payload.duplicateMode === undefined ? 'skip' : payload.duplicateMode
  if (duplicateMode !== 'skip' && duplicateMode !== 'update') {
    throw new Error('Invalid duplicateMode. Expected "skip" or "update".')
  }

  return runTransaction((db) => {
    const selectByName = db.prepare('SELECT id FROM products WHERE LOWER(product_name) = LOWER(?)')
    const insertProduct = db.prepare(
      'INSERT INTO products (product_name, weight, qty) VALUES (?, ?, ?)',
    )
    const updateExisting = db.prepare(
      `UPDATE products
       SET weight = ?,
           qty = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    )

    let inserted = 0
    let updated = 0
    let skipped = 0

    for (const row of payload.rows) {
      const { product_name, weight, qty } = validateProductPayload(row)
      const existing = selectByName.get(product_name)

      if (existing) {
        if (duplicateMode === 'skip') {
          skipped += 1
        } else {
          updateExisting.run(weight, qty, existing.id)
          updated += 1
        }
      } else {
        insertProduct.run(product_name, weight, qty)
        inserted += 1
      }
    }

    return {
      inserted,
      updated,
      skipped,
      products: listProducts(),
    }
  })
}

module.exports = {
  listProducts,
  searchProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  normalizeAliasKey,
  listAliases,
  upsertAliases,
  deleteAlias,
  bulkImportProducts,
  validateProductPayload,
}
