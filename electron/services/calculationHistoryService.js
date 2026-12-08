const { getDatabase, runTransaction } = require('../database/db')

const DEFAULT_ASSISTANT_CONTENT = 'Calculation completed successfully.'
const AUTO_TITLE_ELIGIBLE_TITLES = new Set(['New Calculation', 'New Chat'])
const MAX_TITLE_LENGTH = 120

function roundWeight(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('Weight value must be a finite number.')
  }
  const offset = value >= 0 ? 1e-9 : -1e-9
  const rounded = Math.round(value * 100 + offset) / 100
  return rounded === 0 ? 0 : rounded
}

function validatePositiveInteger(value, errorMessage) {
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

function validatePositiveFiniteNumber(value, errorMessage) {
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

function validateOptionalProductId(value) {
  if (value === undefined || value === null) {
    return null
  }
  return validatePositiveInteger(value, 'Invalid product ID in calculation item.')
}

function validateRequiredString(value, errorMessage) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(errorMessage)
  }
  return value.trim()
}

function normalizeOptionalString(value) {
  if (value === undefined || value === null) {
    return null
  }
  if (typeof value !== 'string') {
    throw new Error('Extracted name must be a string.')
  }
  const trimmed = value.trim()
  return trimmed || null
}

function toPlainConversation(row) {
  if (!row) return null
  return {
    id: Number(row.id),
    title: String(row.title),
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  }
}

function toPlainMessage(row) {
  if (!row) return null
  return {
    id: Number(row.id),
    conversation_id: Number(row.conversation_id),
    role: String(row.role),
    content: String(row.content),
    attachment_path: row.attachment_path ?? null,
    attachment_name: row.attachment_name ?? null,
    created_at: row.created_at ?? null,
  }
}

function toPlainCalculationItem(row) {
  if (!row) return null
  return {
    id: Number(row.id),
    calculation_id: Number(row.calculation_id),
    product_id: row.product_id === null || row.product_id === undefined ? null : Number(row.product_id),
    product_name: String(row.product_name),
    extracted_name: row.extracted_name ?? null,
    invoice_qty: Number(row.invoice_qty),
    box_qty: Number(row.box_qty),
    required_boxes: Number(row.required_boxes),
    box_weight: Number(row.box_weight),
    total_weight: Number(row.total_weight),
  }
}

function toPlainCalculation(row, items = []) {
  if (!row) return null
  return {
    id: Number(row.id),
    conversation_id: Number(row.conversation_id),
    message_id: row.message_id === null || row.message_id === undefined ? null : Number(row.message_id),
    invoice_filename: String(row.invoice_filename),
    total_pieces: Number(row.total_pieces),
    total_boxes: Number(row.total_boxes),
    total_weight: Number(row.total_weight),
    calculation_date: row.calculation_date ?? null,
    items,
  }
}

function validateAndNormalizeItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('At least one calculation item is required.')
  }

  return items.map((item, index) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Calculation item at index ${index} must be an object.`)
    }

    const productId = validateOptionalProductId(item.product_id)
    const productName = validateRequiredString(
      item.product_name,
      `Product name is required for calculation item at index ${index}.`,
    )
    const extractedName = normalizeOptionalString(item.extracted_name)
    const invoiceQty = validatePositiveInteger(
      item.invoice_qty,
      `Invoice quantity for "${productName}" must be a positive integer.`,
    )
    const boxQty = validatePositiveInteger(
      item.box_qty,
      `Box quantity for "${productName}" must be a positive integer.`,
    )
    const boxWeight = validatePositiveFiniteNumber(
      item.box_weight,
      `Box weight for "${productName}" must be a positive number.`,
    )

    // Recompute authoritative whole box count (ceiling) and proportional weight (kg) on the backend.
    const requiredBoxes = Math.ceil(invoiceQty / boxQty)
    const totalWeight = roundWeight((invoiceQty / boxQty) * boxWeight)

    return {
      product_id: productId,
      product_name: productName,
      extracted_name: extractedName,
      invoice_qty: invoiceQty,
      box_qty: boxQty,
      required_boxes: requiredBoxes,
      box_weight: boxWeight,
      total_weight: totalWeight,
    }
  })
}

/**
 * Persist an immutable calculation snapshot alongside its assistant message in one transaction.
 */
function saveCalculationSnapshot(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Calculation snapshot payload is required.')
  }

  const conversationId = validatePositiveInteger(payload.conversation_id, 'Invalid conversation ID.')
  const invoiceFilename = validateRequiredString(
    payload.invoice_filename,
    'Invoice filename is required.',
  )
  validatePositiveInteger(payload.total_pieces, 'Total pieces must be a positive integer.')
  validatePositiveInteger(payload.total_boxes, 'Total boxes must be a positive integer.')
  if (
    typeof payload.total_weight !== 'number' ||
    !Number.isFinite(payload.total_weight) ||
    payload.total_weight < 0
  ) {
    throw new Error('Total weight must be a non-negative number.')
  }

  const normalizedItems = validateAndNormalizeItems(payload.items)
  const assistantContent =
    typeof payload.assistant_content === 'string' && payload.assistant_content.trim()
      ? payload.assistant_content.trim()
      : DEFAULT_ASSISTANT_CONTENT

  const totalPieces = normalizedItems.reduce((sum, item) => sum + item.invoice_qty, 0)
  const totalBoxes = normalizedItems.reduce((sum, item) => sum + item.required_boxes, 0)
  const totalWeight = roundWeight(
    normalizedItems.reduce((sum, item) => sum + item.total_weight, 0),
  )

  return runTransaction((db) => {
    const existingConversation = db
      .prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?')
      .get(conversationId)

    if (!existingConversation) {
      throw new Error('Conversation not found.')
    }

    const messageInsert = db
      .prepare(
        `INSERT INTO messages (conversation_id, role, content, attachment_path, attachment_name)
         VALUES (?, 'assistant', ?, NULL, NULL)`,
      )
      .run(conversationId, assistantContent)
    const messageId = Number(messageInsert.lastInsertRowid)

    const autoTitle = invoiceFilename.slice(0, MAX_TITLE_LENGTH).trim()
    if (autoTitle && AUTO_TITLE_ELIGIBLE_TITLES.has(existingConversation.title)) {
      db.prepare(
        `UPDATE conversations
         SET title = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
      ).run(autoTitle, conversationId)
    } else {
      db.prepare(
        `UPDATE conversations
         SET updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
      ).run(conversationId)
    }

    const historyInsert = db
      .prepare(
        `INSERT INTO calculation_history (
           conversation_id,
           message_id,
           invoice_filename,
           total_pieces,
           total_boxes,
           total_weight
         ) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        conversationId,
        messageId,
        invoiceFilename,
        totalPieces,
        totalBoxes,
        totalWeight,
      )
    const calculationId = Number(historyInsert.lastInsertRowid)

    const insertItemStmt = db.prepare(
      `INSERT INTO calculation_items (
         calculation_id,
         product_id,
         product_name,
         extracted_name,
         invoice_qty,
         box_qty,
         required_boxes,
         box_weight,
         total_weight
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )

    for (const item of normalizedItems) {
      insertItemStmt.run(
        calculationId,
        item.product_id,
        item.product_name,
        item.extracted_name,
        item.invoice_qty,
        item.box_qty,
        item.required_boxes,
        item.box_weight,
        item.total_weight,
      )
    }

    const createdMessageRow = db
      .prepare(
        `SELECT id, conversation_id, role, content, attachment_path, attachment_name, created_at
         FROM messages
         WHERE id = ?`,
      )
      .get(messageId)

    const updatedConversationRow = db
      .prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?')
      .get(conversationId)

    const createdCalculationRow = db
      .prepare(
        `SELECT id, conversation_id, message_id, invoice_filename, total_pieces, total_boxes, total_weight, calculation_date
         FROM calculation_history
         WHERE id = ?`,
      )
      .get(calculationId)

    const createdItemRows = db
      .prepare(
        `SELECT id, calculation_id, product_id, product_name, extracted_name, invoice_qty, box_qty, required_boxes, box_weight, total_weight
         FROM calculation_items
         WHERE calculation_id = ?
         ORDER BY id ASC`,
      )
      .all(calculationId)

    const plainCalculation = toPlainCalculation(
      createdCalculationRow,
      createdItemRows.map(toPlainCalculationItem),
    )
    const plainMessage = {
      ...toPlainMessage(createdMessageRow),
      calculation: plainCalculation,
    }
    const plainConversation = toPlainConversation(updatedConversationRow)

    return {
      message: plainMessage,
      conversation: plainConversation,
      calculation: plainCalculation,
    }
  })
}

/**
 * List all saved calculation snapshots (with their line items) for a conversation.
 */
function listCalculationsByConversation(conversationId) {
  const validConversationId = validatePositiveInteger(conversationId, 'Invalid conversation ID.')
  const db = getDatabase()

  const historyRows = db
    .prepare(
      `SELECT id, conversation_id, message_id, invoice_filename, total_pieces, total_boxes, total_weight, calculation_date
       FROM calculation_history
       WHERE conversation_id = ?
       ORDER BY id DESC`,
    )
    .all(validConversationId)

  if (historyRows.length === 0) {
    return []
  }

  const itemRows = db
    .prepare(
      `SELECT ci.id, ci.calculation_id, ci.product_id, ci.product_name, ci.extracted_name, ci.invoice_qty, ci.box_qty, ci.required_boxes, ci.box_weight, ci.total_weight
       FROM calculation_items ci
       INNER JOIN calculation_history ch ON ch.id = ci.calculation_id
       WHERE ch.conversation_id = ?
       ORDER BY ci.calculation_id ASC, ci.id ASC`,
    )
    .all(validConversationId)

  const itemsByCalculationId = new Map()
  for (const row of itemRows) {
    const plainItem = toPlainCalculationItem(row)
    const list = itemsByCalculationId.get(plainItem.calculation_id)
    if (list) {
      list.push(plainItem)
    } else {
      itemsByCalculationId.set(plainItem.calculation_id, [plainItem])
    }
  }

  return historyRows.map((row) => {
    const calcId = Number(row.id)
    return toPlainCalculation(row, itemsByCalculationId.get(calcId) || [])
  })
}

module.exports = {
  saveCalculationSnapshot,
  listCalculationsByConversation,
}
