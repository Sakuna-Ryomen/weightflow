const electron = require('electron')
const fs = require('fs')
const path = require('path')

const app = electron && typeof electron === 'object' ? electron.app : null

const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024
const PDF_MAGIC_HEADER = '%PDF'

/**
 * Resolve the local attachments directory inside Electron userData (or an optional baseDir for tests).
 */
function getAttachmentsDir(baseDir) {
  if (typeof baseDir === 'string' && baseDir.trim()) {
    return path.join(path.resolve(baseDir.trim()), 'attachments')
  }
  if (!app || typeof app.getPath !== 'function') {
    throw new Error('Electron app is unavailable and no baseDir override was provided.')
  }
  return path.join(app.getPath('userData'), 'attachments')
}

function sanitizePdfFileName(fileName) {
  if (typeof fileName !== 'string' || !fileName.trim()) {
    throw new Error('Attachment file name is required.')
  }

  const trimmed = fileName.trim()
  if (trimmed.includes('\0')) {
    throw new Error('Invalid attachment file name.')
  }

  const segments = trimmed.split(/[\\/]+/).filter(Boolean)
  if (segments.includes('..')) {
    throw new Error('Path traversal is not allowed in attachment file names.')
  }

  const baseName = path.posix.basename(trimmed.replace(/\\/g, '/'))
  if (!baseName || baseName === '.' || baseName === '..') {
    throw new Error('Invalid attachment file name.')
  }

  if (!/\.pdf$/i.test(baseName)) {
    throw new Error('Only PDF attachments (.pdf) are supported.')
  }

  const rawStem = baseName.slice(0, -4)
  const sanitizedStem = rawStem
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^\.+/, '')
    .replace(/^_+|_+$/g, '')

  if (!sanitizedStem) {
    throw new Error('Invalid attachment file name.')
  }

  return `${sanitizedStem}.pdf`
}

function toPdfBuffer(bytes) {
  if (Buffer.isBuffer(bytes)) {
    return bytes
  }
  if (bytes instanceof ArrayBuffer) {
    return Buffer.from(bytes)
  }
  if (ArrayBuffer.isView(bytes)) {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  }
  throw new Error('Attachment bytes must be a Uint8Array, Buffer, or ArrayBuffer.')
}

function validatePdfBuffer(buffer) {
  if (!buffer || buffer.length === 0) {
    throw new Error('Attachment file is empty.')
  }
  if (buffer.length > MAX_ATTACHMENT_BYTES) {
    throw new Error('Attachment exceeds the 25 MB maximum file size.')
  }
  if (buffer.length < 4 || buffer.subarray(0, 4).toString('ascii') !== PDF_MAGIC_HEADER) {
    throw new Error('Invalid or corrupted PDF file: missing %PDF header.')
  }
}

function buildContainedFilePath(attachmentsDir, safeName) {
  const resolvedDir = path.resolve(attachmentsDir)
  const timestamp = Date.now()
  const stem = safeName.slice(0, -4)

  let candidateName = `${timestamp}-${safeName}`
  let candidatePath = path.resolve(resolvedDir, candidateName)
  let counter = 1

  while (fs.existsSync(candidatePath)) {
    candidateName = `${timestamp}-${counter}-${stem}.pdf`
    candidatePath = path.resolve(resolvedDir, candidateName)
    counter += 1
  }

  const relativePath = path.relative(resolvedDir, candidatePath)
  if (!relativePath || relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    throw new Error('Resolved attachment path escapes the attachments directory.')
  }

  return candidatePath
}

/**
 * Validate and persist a PDF invoice attachment into the local attachments directory.
 */
function saveInvoiceAttachment(payload, options = {}) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Attachment payload is required.')
  }

  const { fileName, bytes } = payload
  const safeOriginalName = sanitizePdfFileName(fileName)
  const buffer = toPdfBuffer(bytes)
  validatePdfBuffer(buffer)

  const attachmentsDir = getAttachmentsDir(options?.baseDir)
  fs.mkdirSync(attachmentsDir, { recursive: true })

  const savedFullPath = buildContainedFilePath(attachmentsDir, safeOriginalName)
  fs.writeFileSync(savedFullPath, buffer)

  return {
    attachment_name: safeOriginalName,
    attachment_path: savedFullPath,
    size: buffer.length,
  }
}

module.exports = {
  MAX_ATTACHMENT_BYTES,
  getAttachmentsDir,
  saveInvoiceAttachment,
}
