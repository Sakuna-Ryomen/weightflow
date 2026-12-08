const { Readable } = require('stream')
const path = require('path')
const ExcelJS = require('exceljs')
const { listProducts, validateProductPayload } = require('./productService')

const MAX_IMPORT_BYTES = 15 * 1024 * 1024
const HEADER_SCAN_LIMIT = 5

const NAME_HEADERS = new Set([
  'product_name',
  'product name',
  'product',
  'name',
  'item',
  'item name',
  'description',
])

const WEIGHT_HEADERS = new Set([
  'weight',
  'weight (kg)',
  'weight(kg)',
  'weight per box',
  'weight/box',
  'box weight',
  'kg/box',
  'wt',
  'kg',
])

const QTY_HEADERS = new Set([
  'qty',
  'qty/box',
  'qty per box',
  'qty/ctn',
  'box qty',
  'quantity',
  'quantity per box',
  'pcs',
  'pcs/box',
  'pcs per box',
  'pieces per box',
  'pcs/ctn',
  'units',
])

const WEIGHT_UNIT_REGEX = /^([+-]?\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:kgs?|kilograms?)?$/i
const QTY_UNIT_REGEX = /^([+-]?\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:pcs?|pieces?|units?|nos?|boxes|box)?$/i

function validateSpreadsheetFileName(fileName) {
  if (typeof fileName !== 'string' || !fileName.trim()) {
    throw new Error('Spreadsheet file name is required.')
  }
  const trimmed = fileName.trim()
  if (trimmed.includes('\0')) {
    throw new Error('Invalid spreadsheet file name.')
  }
  const baseName = path.posix.basename(trimmed.replace(/\\/g, '/'))
  if (!baseName || baseName === '.' || baseName === '..') {
    throw new Error('Invalid spreadsheet file name.')
  }
  const match = baseName.match(/\.(xlsx|csv)$/i)
  if (!match) {
    throw new Error('Only .xlsx and .csv spreadsheet files are supported.')
  }
  return {
    fileName: baseName,
    extension: match[1].toLowerCase(),
  }
}

function toSpreadsheetBuffer(bytes) {
  let buffer
  if (Buffer.isBuffer(bytes)) {
    buffer = bytes
  } else if (bytes instanceof ArrayBuffer) {
    buffer = Buffer.from(bytes)
  } else if (ArrayBuffer.isView(bytes)) {
    buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  } else {
    throw new Error('Spreadsheet bytes must be a Uint8Array, Buffer, or ArrayBuffer.')
  }

  if (buffer.length === 0) {
    throw new Error('Spreadsheet file is empty.')
  }
  if (buffer.length > MAX_IMPORT_BYTES) {
    throw new Error('Spreadsheet exceeds the 15 MB maximum file size.')
  }
  return buffer
}

function extractCellValue(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value
  }
  if (value instanceof Date) {
    return value.toISOString()
  }
  if (typeof value === 'object') {
    if (Array.isArray(value.richText)) {
      return value.richText
        .map((part) => (part && typeof part.text === 'string' ? part.text : ''))
        .join('')
    }
    if ('result' in value) {
      return extractCellValue(value.result)
    }
    if ('text' in value) {
      return extractCellValue(value.text)
    }
    if ('error' in value) {
      return ''
    }
  }
  return String(value)
}

function normalizeHeaderText(value) {
  return String(extractCellValue(value))
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

function getRowNonEmptyColumns(row) {
  const cols = []
  const maxCol = Math.max(row.cellCount || 0, Array.isArray(row.values) ? row.values.length - 1 : 0)
  for (let col = 1; col <= maxCol; col += 1) {
    const text = String(extractCellValue(row.getCell(col).value)).trim()
    if (text !== '') {
      cols.push(col)
    }
  }
  return cols
}

function collectNonEmptyRows(worksheet) {
  const rows = []
  worksheet.eachRow({ includeEmpty: false }, (row) => {
    if (getRowNonEmptyColumns(row).length > 0) {
      rows.push(row)
    }
  })
  return rows
}

function detectColumns(nonEmptyRows) {
  const scanLimit = Math.min(HEADER_SCAN_LIMIT, nonEmptyRows.length)

  for (let i = 0; i < scanLimit; i += 1) {
    const row = nonEmptyRows[i]
    const populatedCols = getRowNonEmptyColumns(row)
    let nameCol = null
    let weightCol = null
    let qtyCol = null

    for (const col of populatedCols) {
      const header = normalizeHeaderText(row.getCell(col).value)
      if (!nameCol && NAME_HEADERS.has(header)) {
        nameCol = col
      } else if (!weightCol && WEIGHT_HEADERS.has(header)) {
        weightCol = col
      } else if (!qtyCol && QTY_HEADERS.has(header)) {
        qtyCol = col
      }
    }

    if (nameCol && weightCol && qtyCol) {
      return {
        nameCol,
        weightCol,
        qtyCol,
        dataRows: nonEmptyRows.slice(i + 1),
      }
    }
  }

  const hasThreePlusCells = nonEmptyRows
    .slice(0, scanLimit)
    .some((row) => getRowNonEmptyColumns(row).length >= 3)

  if (!hasThreePlusCells) {
    return null
  }

  return {
    nameCol: 1,
    weightCol: 2,
    qtyCol: 3,
    dataRows: nonEmptyRows,
  }
}

function parseNumericCell(rawValue, unitRegex) {
  if (typeof rawValue === 'number') {
    return rawValue
  }
  const trimmed = String(rawValue ?? '').trim()
  if (!trimmed) {
    return ''
  }
  const match = trimmed.match(unitRegex)
  if (!match) {
    return trimmed
  }
  return Number(match[1].replace(/,/g, ''))
}

/**
 * Parse an .xlsx (all non-empty worksheets) or .csv product catalog spreadsheet and
 * classify rows as new, existing, or invalid.
 */
async function parseProductsSpreadsheet(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Spreadsheet payload is required.')
  }

  const { fileName: cleanFileName, extension } = validateSpreadsheetFileName(payload.fileName)
  const buffer = toSpreadsheetBuffer(payload.bytes)

  const workbook = new ExcelJS.Workbook()
  if (extension === 'xlsx') {
    await workbook.xlsx.load(buffer)
  } else {
    await workbook.csv.read(Readable.from(buffer))
  }

  const nonEmptySheets = []
  for (const worksheet of workbook.worksheets) {
    const rows = collectNonEmptyRows(worksheet)
    if (rows.length > 0) {
      nonEmptySheets.push({ worksheet, rows })
    }
  }

  if (nonEmptySheets.length === 0) {
    return {
      fileName: cleanFileName,
      sheetName: workbook.worksheets[0]?.name || '',
      sheetNames: [],
      totalRows: 0,
      validRows: [],
      existingRows: [],
      invalidRows: [],
    }
  }

  const existingByLowerName = new Map()
  for (const product of listProducts()) {
    existingByLowerName.set(product.product_name.toLowerCase(), product)
  }

  const seenInFile = new Map()
  const validRows = []
  const existingRows = []
  const invalidRows = []
  const parsedSheetNames = []
  let detectedAnyColumns = false

  for (let sheetIndex = 0; sheetIndex < nonEmptySheets.length; sheetIndex += 1) {
    const { worksheet, rows: nonEmptyRows } = nonEmptySheets[sheetIndex]
    const detected = detectColumns(nonEmptyRows)
    if (!detected) {
      continue
    }

    detectedAnyColumns = true
    parsedSheetNames.push(worksheet.name)
    const { nameCol, weightCol, qtyCol, dataRows } = detected

    for (const row of dataRows) {
      const rawNameValue = extractCellValue(row.getCell(nameCol).value)
      const rawWeightValue = extractCellValue(row.getCell(weightCol).value)
      const rawQtyValue = extractCellValue(row.getCell(qtyCol).value)

      const rawName = String(rawNameValue ?? '').trim().replace(/\s+/g, ' ')
      const rawWeightText = String(rawWeightValue ?? '').trim()
      const rawQtyText = String(rawQtyValue ?? '').trim()

      if (!rawName && !rawWeightText && !rawQtyText) {
        continue
      }

      const parsedWeight = parseNumericCell(rawWeightValue, WEIGHT_UNIT_REGEX)
      const parsedQty = parseNumericCell(rawQtyValue, QTY_UNIT_REGEX)

      try {
        const validated = validateProductPayload({
          product_name: rawName,
          weight: parsedWeight,
          qty: parsedQty,
        })

        const lowerName = validated.product_name.toLowerCase()
        if (seenInFile.has(lowerName)) {
          const firstSeen = seenInFile.get(lowerName)
          invalidRows.push({
            sheetIndex,
            sheetName: worksheet.name,
            rowNumber: row.number,
            product_name: validated.product_name,
            weight: validated.weight,
            qty: validated.qty,
            status: 'invalid',
            error: `Duplicate product name in spreadsheet (first seen in "${firstSeen.sheetName}" row ${firstSeen.rowNumber}).`,
          })
          continue
        }

        seenInFile.set(lowerName, { sheetName: worksheet.name, rowNumber: row.number })
        const existingProduct = existingByLowerName.get(lowerName)
        if (existingProduct) {
          existingRows.push({
            sheetIndex,
            sheetName: worksheet.name,
            rowNumber: row.number,
            product_name: validated.product_name,
            weight: validated.weight,
            qty: validated.qty,
            status: 'existing',
            existingProduct,
          })
        } else {
          validRows.push({
            sheetIndex,
            sheetName: worksheet.name,
            rowNumber: row.number,
            product_name: validated.product_name,
            weight: validated.weight,
            qty: validated.qty,
            status: 'new',
          })
        }
      } catch (error) {
        invalidRows.push({
          sheetIndex,
          sheetName: worksheet.name,
          rowNumber: row.number,
          product_name: rawName,
          weight:
            typeof parsedWeight === 'number' && Number.isFinite(parsedWeight)
              ? parsedWeight
              : rawWeightText,
          qty:
            typeof parsedQty === 'number' && Number.isFinite(parsedQty)
              ? parsedQty
              : rawQtyText,
          status: 'invalid',
          error: error instanceof Error ? error.message : 'Invalid product row.',
        })
      }
    }
  }

  if (!detectedAnyColumns) {
    throw new Error(
      'Could not detect Product Name, Weight, and Qty columns. Include a header row or at least 3 columns.',
    )
  }

  const sheetSummary =
    parsedSheetNames.length === 1
      ? parsedSheetNames[0]
      : `${parsedSheetNames.length} sheets: ${parsedSheetNames.join(', ')}`

  return {
    fileName: cleanFileName,
    sheetName: sheetSummary,
    sheetNames: parsedSheetNames,
    totalRows: validRows.length + existingRows.length + invalidRows.length,
    validRows,
    existingRows,
    invalidRows,
  }
}

module.exports = {
  MAX_IMPORT_BYTES,
  parseProductsSpreadsheet,
}
