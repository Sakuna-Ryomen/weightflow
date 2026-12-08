const { getDatabase, runTransaction } = require('../database/db')
const { listCalculationsByConversation } = require('./calculationHistoryService')

const DEFAULT_CONVERSATION_TITLE = 'New Calculation'
const MAX_TITLE_LENGTH = 120
const VALID_ROLES = new Set(['user', 'assistant', 'system'])
const AUTO_TITLE_ELIGIBLE_TITLES = new Set(['New Calculation', 'New Chat'])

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

function validateConversationId(id) {
  if (typeof id !== 'number' && typeof id !== 'string') {
    throw new Error('Invalid conversation ID.')
  }
  if (typeof id === 'string' && id.trim() === '') {
    throw new Error('Invalid conversation ID.')
  }
  const parsed = typeof id === 'number' ? id : Number(id)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error('Invalid conversation ID.')
  }
  return parsed
}

function normalizeCreateTitle(title) {
  if (title === undefined || title === null) {
    return DEFAULT_CONVERSATION_TITLE
  }
  if (typeof title !== 'string') {
    throw new Error('Conversation title must be a string.')
  }
  const trimmed = title.trim().slice(0, MAX_TITLE_LENGTH).trim()
  return trimmed || DEFAULT_CONVERSATION_TITLE
}

function validateRequiredTitle(title) {
  if (typeof title !== 'string') {
    throw new Error('Conversation title is required.')
  }
  const trimmed = title.trim().slice(0, MAX_TITLE_LENGTH).trim()
  if (!trimmed) {
    throw new Error('Conversation title is required.')
  }
  return trimmed
}

function validateRole(role) {
  if (typeof role !== 'string' || !VALID_ROLES.has(role)) {
    throw new Error('Invalid message role. Expected "user", "assistant", or "system".')
  }
  return role
}

function validateContent(content) {
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('Message content is required.')
  }
  return content
}

function normalizeOptionalString(value, fieldName) {
  if (value === undefined || value === null) {
    return null
  }
  if (typeof value !== 'string') {
    throw new Error(`${fieldName} must be a string.`)
  }
  const trimmed = value.trim()
  return trimmed || null
}

function normalizeAutoTitle(value) {
  if (value === undefined || value === null) {
    return null
  }
  if (typeof value !== 'string') {
    throw new Error('Auto title must be a string.')
  }
  const trimmed = value.trim().slice(0, MAX_TITLE_LENGTH).trim()
  return trimmed || null
}

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

/**
 * List all conversations ordered by most recently updated first.
 */
function listConversations() {
  const db = getDatabase()
  const rows = db
    .prepare(
      `SELECT id, title, created_at, updated_at
       FROM conversations
       ORDER BY updated_at DESC, id DESC`,
    )
    .all()
  return rows.map(toPlainConversation)
}

/**
 * Search conversations by title using case-insensitive LIKE matching.
 */
function searchConversations(query) {
  if (typeof query !== 'string' || !query.trim()) {
    return listConversations()
  }

  const pattern = `%${escapeLikePattern(query.trim())}%`
  const db = getDatabase()
  const rows = db
    .prepare(
      `SELECT id, title, created_at, updated_at
       FROM conversations
       WHERE LOWER(title) LIKE LOWER(?) ESCAPE '\\'
       ORDER BY updated_at DESC, id DESC`,
    )
    .all(pattern)
  return rows.map(toPlainConversation)
}

/**
 * Create a new conversation with an optional title (defaults to "New Calculation").
 */
function createConversation(title) {
  const normalizedTitle = normalizeCreateTitle(title)
  const db = getDatabase()
  const result = db
    .prepare('INSERT INTO conversations (title) VALUES (?)')
    .run(normalizedTitle)
  const created = db
    .prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?')
    .get(Number(result.lastInsertRowid))
  return toPlainConversation(created)
}

/**
 * Retrieve a conversation by ID along with its messages ordered chronologically.
 */
function getConversation(id) {
  const conversationId = validateConversationId(id)
  const db = getDatabase()
  const conversation = db
    .prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?')
    .get(conversationId)

  if (!conversation) {
    throw new Error('Conversation not found.')
  }

  const messages = db
    .prepare(
      `SELECT id, conversation_id, role, content, attachment_path, attachment_name, created_at
       FROM messages
       WHERE conversation_id = ?
       ORDER BY id ASC`,
    )
    .all(conversationId)

  const calculations = listCalculationsByConversation(conversationId)
  const calculationByMessageId = new Map()
  for (const calc of calculations) {
    if (calc.message_id !== null && calc.message_id !== undefined) {
      calculationByMessageId.set(calc.message_id, calc)
    }
  }

  return {
    ...toPlainConversation(conversation),
    messages: messages.map((row) => {
      const plainMessage = toPlainMessage(row)
      return {
        ...plainMessage,
        calculation: calculationByMessageId.get(plainMessage.id) || null,
      }
    }),
  }
}

/**
 * Rename an existing conversation and refresh its updated_at timestamp.
 */
function renameConversation(id, title) {
  const conversationId = validateConversationId(id)
  const normalizedTitle = validateRequiredTitle(title)

  return runTransaction((db) => {
    const result = db
      .prepare(
        `UPDATE conversations
         SET title = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
      )
      .run(normalizedTitle, conversationId)

    if (result.changes === 0) {
      throw new Error('Conversation not found.')
    }

    const updated = db
      .prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?')
      .get(conversationId)
    return toPlainConversation(updated)
  })
}

/**
 * Delete a conversation by ID (cascades to messages via foreign key).
 */
function deleteConversation(id) {
  const conversationId = validateConversationId(id)

  return runTransaction((db) => {
    const result = db.prepare('DELETE FROM conversations WHERE id = ?').run(conversationId)
    if (result.changes === 0) {
      throw new Error('Conversation not found.')
    }
    return { id: conversationId, deleted: true }
  })
}

/**
 * Append a message to a conversation, updating updated_at and optionally auto-titling.
 */
function addMessage(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Message payload is required.')
  }

  const {
    conversation_id,
    role,
    content,
    attachment_path = null,
    attachment_name = null,
    auto_title = null,
  } = payload

  const conversationId = validateConversationId(conversation_id)
  const validRole = validateRole(role)
  const validContent = validateContent(content)
  const normalizedAttachmentPath = normalizeOptionalString(attachment_path, 'Attachment path')
  const normalizedAttachmentName = normalizeOptionalString(attachment_name, 'Attachment name')
  const normalizedAutoTitle = normalizeAutoTitle(auto_title)

  return runTransaction((db) => {
    const existing = db
      .prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?')
      .get(conversationId)

    if (!existing) {
      throw new Error('Conversation not found.')
    }

    const insertResult = db
      .prepare(
        `INSERT INTO messages (conversation_id, role, content, attachment_path, attachment_name)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        conversationId,
        validRole,
        validContent,
        normalizedAttachmentPath,
        normalizedAttachmentName,
      )

    if (normalizedAutoTitle && AUTO_TITLE_ELIGIBLE_TITLES.has(existing.title)) {
      db.prepare(
        `UPDATE conversations
         SET title = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
      ).run(normalizedAutoTitle, conversationId)
    } else {
      db.prepare(
        `UPDATE conversations
         SET updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
      ).run(conversationId)
    }

    const createdMessage = db
      .prepare(
        `SELECT id, conversation_id, role, content, attachment_path, attachment_name, created_at
         FROM messages
         WHERE id = ?`,
      )
      .get(Number(insertResult.lastInsertRowid))

    const updatedConversation = db
      .prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?')
      .get(conversationId)

    return {
      message: toPlainMessage(createdMessage),
      conversation: toPlainConversation(updatedConversation),
    }
  })
}

module.exports = {
  listConversations,
  searchConversations,
  createConversation,
  getConversation,
  renameConversation,
  deleteConversation,
  addMessage,
}
