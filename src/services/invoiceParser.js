const Y_TOLERANCE_PT = 3

const UNIT_ALIASES = new Map([
  ['pc', 'pcs'],
  ['pcs', 'pcs'],
  ['piece', 'pcs'],
  ['pieces', 'pcs'],
  ['no', 'nos'],
  ['nos', 'nos'],
  ['unit', 'units'],
  ['units', 'units'],
  ['box', 'box'],
  ['boxes', 'boxes'],
  ['ctn', 'ctn'],
  ['ctns', 'ctn'],
  ['carton', 'ctn'],
  ['cartons', 'ctn'],
])

const UNIT_PATTERN = '(?:pcs|pc|pieces?|nos|no|units?|boxes|box|ctns?|cartons?)'

const METADATA_LINE_PATTERNS = [
  /^(?:tax\s+)?invoice(?:\s+(?:no|number|#|id|date|\(page\s*\d+\)))?\b/i,
  /^(?:inv|bill|order|po|p\.o\.|challan|receipt|voucher|ref|ack|doc|irn|eway|e-way|cewb|vehicle|transporter)\.?\s*(?:no|number|#|date|bill|id|details)?\b/i,
  /^(?:date|dated|due\s*date|invoice\s*date|order\s*date|ack\s*date|delivery\s*note(?:\s*date)?|generated\s+(?:date|by)|valid\s+upto|approx\s+distance|supply\s+type|transaction\s+type|mode\/terms)\b/i,
  /\b(?:gstin|gst\s*no|pan\s*no|cin\s*no|company'?s\s+pan|fssai|state\s*name|state\s*code|place\s+of\s+supply|e-way\s*bill|eway\s*bill)\b/i,
  /\b\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]\b/,
  /^(?:bill\s*to|billed\s*to|ship\s*to|shipped\s*to|dispatch(?:ed)?\s*(?:from|through|doc)|from\s+to|sold\s*by|buyer|consignee|supplier|customer|vendor|destination|terms\s+of\s+delivery|other\s+references)\b/i,
  /^(?:address|phone|tel|mob|mobile|email|e-mail|website|web|bank\s+name|ifsc|a\/c\s*no|account\s*no|upi|name\s*:)\b/i,
  /^(?:terms(?:\s+and\s+conditions)?|payment\s+terms|notes?|remarks?|declaration|we\s+declare|goods\s+described|and\s+not\s+for\s+any)\b/i,
  /^(?:authorized\s+signatory|authorised\s+signatory|for\s+.+\b(?:signatory|limited|ltd|pvt)\b|thank\s+you\b|subject\s+to\b|this\s+is\s+a\s+computer\s+generated)/i,
  /^(?:continued\s+to\s+page|page\s+\d+(?:\s*(?:of|\/)\s*\d+)?)\b/i,
  /^(?:\d+\.\s*(?:e-way\s+bill|address|goods|transportation|vehicle)\s+details)\b/i,
  /^(?:https?:\/\/|www\.)\S+$/i,
  /^[\w.+-]+@[\w-]+\.[\w.-]+$/i,
  /^\d{8,14}$/,
]

const SUMMARY_LABEL_REGEX =
  /^(?:sub[\s-]*total|grand\s*total|net\s*total|total\s*(?:amount|amt|qty|quantity|boxes|weight|items|value|tax|inv\s*amt)?|total|tot\.?\s*taxable\s*amt|round(?:ing)?\s*off|discount|disc|cgst|sgst|igst|utgst|gst|cess|vat|tax|amount\s+(?:chargeable|in\s+words)|tax\s+amount|inr|rupees|balance\s*due|amount\s*paid|previous\s*balance|freight|shipping|packing|delivery\s*charges?|courier(?:\s*charges?)?)$/i

const SUMMARY_PREFIX_REGEX =
  /^(?:sub[\s-]*total|grand\s*total|net\s*total|total\s+(?:amount|amt|qty|quantity|boxes|weight|items|value|tax|inv)|tot\.?\s*taxable\s*amt|total\s+\d|round(?:ing)?\s*off|cgst|sgst|igst|utgst|cess|amount\s+chargeable|tax\s+amount|inr\s+(?:one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|crore)|balance\s*due|amount\s*paid|previous\s*balance|shipping\s*(?:&|and)?\s*handling|freight\s*charges?|delivery\s*charges?)\b/i

const TABLE_HEADER_KEYWORDS = new Set([
  'sl',
  'slno',
  'sr',
  'srno',
  'sno',
  'no',
  'item',
  'items',
  'product',
  'products',
  'description',
  'goods',
  'particulars',
  'hsn',
  'sac',
  'hsnsac',
  'code',
  'qty',
  'quantity',
  'unit',
  'units',
  'uom',
  'rate',
  'price',
  'mrp',
  'amount',
  'amt',
  'total',
  'disc',
  'discount',
  'tax',
  'taxable',
  'marginal',
  'per',
  'igst',
  'cgst',
  'sgst',
  'gst',
])

const SERIAL_COLUMN_REGEX = /^#?\d{1,3}[.)]?$/
const CURRENCY_TOKEN_REGEX = /^(?:₹|rs\.?|inr|\$|usd|€|£)\s*\d+(?:,\d{3})*(?:\.\d+)?$/i
const PERCENT_TOKEN_REGEX = /^\d+(?:\.\d+)?\s*%$/
const PLAIN_NUMBER_REGEX = /^\d+(?:,\d{2,3})*(?:\.\d+)?$/
const TRAILING_PRICE_REGEX = new RegExp(
  `^(.*?)\\s+(?:(?:₹|rs\\.?|inr|\\$|usd|€|£)\\s*\\d+(?:,\\d{2,3})*(?:\\.\\d+)?|\\d+(?:,\\d{2,3})*\\.\\d{2})$`,
  'i',
)
const UNIT_QTY_FINDER_REGEX = new RegExp(
  `(?<!/)\\b(\\d+(?:,\\d{2,3})*(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})\\b(?!\\s*/)`,
  'gi',
)
const SECONDARY_SECTION_MARKER_REGEX =
  /^(?:1\.\s*e-way\s+bill\s+details|e-way\s+bill\b|3\.\s*goods\s+details\b)/i
const INVOICE_FOOTER_MARKER_REGEX =
  /^(?:amount\s+chargeable\s*\(in\s+words\)|hsn\/sac\s+taxable|declaration\b)/i
const HSN_TAX_SUMMARY_LINE_REGEX = /^\d{4,8}\s+[\d,]+\.\d{2}\s+\d+(?:\.\d+)?\s*%/i

function normalizeUnit(rawUnit) {
  if (!rawUnit || typeof rawUnit !== 'string') return null
  return UNIT_ALIASES.get(rawUnit.trim().toLowerCase()) || null
}

function parsePositiveNumber(rawNum) {
  if (typeof rawNum !== 'string' && typeof rawNum !== 'number') return null
  const cleaned = String(rawNum).replace(/,/g, '').trim()
  if (!cleaned || !/^\d+(?:\.\d+)?$/.test(cleaned)) return null
  const num = Number(cleaned)
  if (!Number.isFinite(num) || num <= 0) return null
  return num
}

function isDecimalFormat(raw) {
  return /\.\d+$/.test(String(raw).trim())
}

function isLikelyHsnCode(raw) {
  const cleaned = String(raw).replace(/,/g, '').trim()
  return /^\d{4}(?:\d{2}){0,2}$/.test(cleaned)
}

function stripLeadingSerialAndHsn(text) {
  return text
    .replace(/^#?\d{1,3}[.)]\s+/, '')
    .replace(/^(?:0?\d{1,3})\s+(?=[A-Za-z])/, '')
    .replace(/^\d{6,8}\s+(?=[A-Za-z])/, '')
    .trim()
}

function stripTrailingCodesAndPricing(text) {
  let working = text.trim()
  for (let i = 0; i < 4; i += 1) {
    const next = working
      .replace(/\s+\d+(?:\.\d+)?\s*\/\s*(?:pcs|pc|nos|no|unit|units|box|boxes|ctn)\s*$/i, '')
      .replace(/\s+\d+(?:\.\d+)?\s*%\s*$/i, '')
      .replace(/\s+\b\d{6,8}\b\s*$/i, '')
      .trim()
    if (next === working) break
    working = next
  }
  return working
}

function cleanProductName(raw) {
  if (typeof raw !== 'string') return ''
  return stripTrailingCodesAndPricing(stripLeadingSerialAndHsn(raw))
    .replace(/^[-–—:|,\s]+/, '')
    .replace(/[-–—:|,\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function isValidProductName(name) {
  if (!name || name.length < 2) return false
  if (!/[a-zA-Z]{2,}/.test(name)) return false
  const normalized = name.toLowerCase().replace(/[:\-.,]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (SUMMARY_LABEL_REGEX.test(normalized)) return false
  if (SUMMARY_PREFIX_REGEX.test(normalized)) return false
  if (/^(?:sl|sr|s)\.?\s*no\.?$/i.test(normalized)) return false
  if (/^(?:code|no|date|irn|ack|pan|cin|gstin|state|from|to)$/i.test(normalized)) return false
  return true
}

function isTableHeaderLine(line) {
  const tokens = line
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  if (tokens.length < 2) return false

  let headerMatches = 0
  for (const token of tokens) {
    if (TABLE_HEADER_KEYWORDS.has(token)) {
      headerMatches += 1
    }
  }

  if (headerMatches >= 3) return true
  if (headerMatches >= 2 && !/\d/.test(line)) return true
  return false
}

function isSkippableLine(line) {
  if (!line || line.length < 2) return true
  if (/^[-=_.*#~|+]{3,}$/.test(line)) return true
  if (HSN_TAX_SUMMARY_LINE_REGEX.test(line)) return true
  if (METADATA_LINE_PATTERNS.some((pattern) => pattern.test(line))) return true
  if (SUMMARY_PREFIX_REGEX.test(line)) return true
  if (isTableHeaderLine(line)) return true
  return false
}

function pickBestUnitQuantity(matches) {
  if (matches.length === 0) return null
  const integerMatches = matches.filter((m) => !isDecimalFormat(m.rawValue))
  if (integerMatches.length > 0) {
    return integerMatches[0]
  }
  return matches[0]
}

function findUnitQuantitiesInText(text) {
  const found = []
  UNIT_QTY_FINDER_REGEX.lastIndex = 0
  let match = UNIT_QTY_FINDER_REGEX.exec(text)
  while (match) {
    const value = parsePositiveNumber(match[1])
    const unit = normalizeUnit(match[2])
    if (value !== null && unit) {
      found.push({
        rawValue: match[1],
        value,
        unit,
        index: match.index,
      })
    }
    match = UNIT_QTY_FINDER_REGEX.exec(text)
  }
  return found
}

function selectNumericQuantityColumn(numericCols) {
  if (numericCols.length === 0) return null
  if (numericCols.length === 1) {
    return isDecimalFormat(numericCols[0].raw) ? null : numericCols[0].value
  }

  for (let i = 0; i <= numericCols.length - 3; i += 1) {
    const a = numericCols[i]
    const b = numericCols[i + 1]
    const c = numericCols[i + 2]
    if (Math.abs(a.value * b.value - c.value) <= Math.max(0.05, c.value * 0.005)) {
      if (!isDecimalFormat(a.raw)) return a.value
      if (!isDecimalFormat(b.raw)) return b.value
      return a.value
    }
  }

  const nonDecimalCols = numericCols.filter((col) => !isDecimalFormat(col.raw))
  if (nonDecimalCols.length === 0) return null

  if (nonDecimalCols.length >= 2 && isLikelyHsnCode(nonDecimalCols[0].raw)) {
    return nonDecimalCols[1].value
  }

  return nonDecimalCols[0].value
}

function parseColumnizedLine(line) {
  const cols = line
    .split(/\s*\|\s*|\t+|\s{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)

  if (cols.length < 2) return null

  let startIdx = 0
  if (cols.length >= 3 && SERIAL_COLUMN_REGEX.test(cols[0])) {
    startIdx = 1
  }

  if (
    cols.length - startIdx >= 3 &&
    /^[A-Z0-9-]{3,12}$/i.test(cols[startIdx]) &&
    !/[a-zA-Z]{3,}/.test(cols[startIdx]) &&
    /[a-zA-Z]{2,}/.test(cols[startIdx + 1])
  ) {
    startIdx += 1
  }

  const rawName = cols[startIdx]
  const rest = cols.slice(startIdx + 1)
  if (!rawName || rest.length === 0) return null

  const productName = cleanProductName(rawName)
  if (!isValidProductName(productName)) return null

  // Pass 1: Search all remaining columns for `<qty> <unit>` (preferring integer quantities over decimal rates)
  const restJoined = rest.join('  ')
  const unitMatches = findUnitQuantitiesInText(restJoined)
  const bestUnitQty = pickBestUnitQuantity(unitMatches)
  if (bestUnitQty) {
    return {
      productName,
      quantity: bestUnitQty.value,
      unit: bestUnitQty.unit,
    }
  }

  // Pass 2: Fall back to plain numeric columns (ignoring currency and percentages)
  const numericCols = []
  for (const col of rest) {
    if (CURRENCY_TOKEN_REGEX.test(col) || PERCENT_TOKEN_REGEX.test(col)) continue
    if (PLAIN_NUMBER_REGEX.test(col)) {
      const value = parsePositiveNumber(col)
      if (value !== null) {
        numericCols.push({ raw: col, value })
      }
    }
  }

  const quantity = selectNumericQuantityColumn(numericCols)
  if (quantity === null) return null

  return { productName, quantity, unit: null }
}

function stripTrailingPrices(line) {
  let working = line.trim()
  let strippedCount = 0

  for (let i = 0; i < 3; i += 1) {
    const match = working.match(TRAILING_PRICE_REGEX)
    if (!match) break
    working = match[1].trim()
    strippedCount += 1
  }

  return { text: working, strippedCount }
}

function parseSuffixPatterns(line) {
  const hasLeadingSerial = /^#?\d{1,3}(?:[.)]\s+|\s+(?=[A-Za-z]))/.test(line)
  const { text: withoutPrices, strippedCount } = stripTrailingPrices(line)

  // Pattern A: Parenthetical or bracketed quantity at the end: "Product (Qty: 120 pcs)" or "Product [120]"
  const parenQtyRegex = new RegExp(
    `^(.+?)\\s*[\\(\\[]\\s*(?:qty|quantity)?\\s*[:\\-]?\\s*(\\d+(?:,\\d{2,3})*(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})?\\s*[\\)\\]]$`,
    'i',
  )
  let match = withoutPrices.match(parenQtyRegex)
  if (match) {
    const productName = cleanProductName(match[1])
    const quantity = parsePositiveNumber(match[2])
    const unit = normalizeUnit(match[3])
    if (isValidProductName(productName) && quantity !== null) {
      return { productName, quantity, unit }
    }
  }

  // Pattern B: Explicit "Qty: 120 pcs" suffix
  const explicitQtyRegex = new RegExp(
    `^(.+?)\\s*(?:[-–—,|:]\\s*)?\\b(?:qty|quantity)\\s*[:\\-]?\\s*(\\d+(?:,\\d{2,3})*(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})?\\b\\s*$`,
    'i',
  )
  match = withoutPrices.match(explicitQtyRegex)
  if (match) {
    const productName = cleanProductName(match[1])
    const quantity = parsePositiveNumber(match[2])
    const unit = normalizeUnit(match[3])
    if (isValidProductName(productName) && quantity !== null) {
      return { productName, quantity, unit }
    }
  }

  // Pattern C: Multiplier suffix: "Product x 120", "Product × 120 pcs", "Product * 120"
  const multiplierRegex = new RegExp(
    `^(.+?)\\s+[x×*]\\s*(\\d+(?:,\\d{2,3})*(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})?\\s*$`,
    'i',
  )
  match = withoutPrices.match(multiplierRegex)
  if (match) {
    const productName = cleanProductName(match[1])
    const quantity = parsePositiveNumber(match[2])
    const unit = normalizeUnit(match[3])
    if (isValidProductName(productName) && quantity !== null) {
      return { productName, quantity, unit }
    }
  }

  // Pattern D: Dash / colon suffix: "Product - 120 pcs" or "Product - 120"
  const dashRegex = new RegExp(
    `^(.+?)\\s+[-–—:]\\s*(\\d+(?:,\\d{2,3})*(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})?\\s*$`,
    'i',
  )
  match = withoutPrices.match(dashRegex)
  if (match) {
    const productName = cleanProductName(match[1])
    const quantity = parsePositiveNumber(match[2])
    const unit = normalizeUnit(match[3])
    if (isValidProductName(productName) && quantity !== null) {
      return { productName, quantity, unit }
    }
  }

  // Embedded unit quantities (e.g., "1 Hair Pure ... 33059090 18 % 299.00/pcs 576 pcs 190.68 pcs 1,09,831.68")
  const unitMatches = findUnitQuantitiesInText(withoutPrices)
  const bestUnitMatch = pickBestUnitQuantity(unitMatches)
  if (bestUnitMatch && bestUnitMatch.index > 2) {
    const beforeQty = withoutPrices.slice(0, bestUnitMatch.index).trim()
    const productName = cleanProductName(beforeQty)
    if (isValidProductName(productName)) {
      return {
        productName,
        quantity: bestUnitMatch.value,
        unit: bestUnitMatch.unit,
      }
    }
  }

  // Pattern E: Single-spaced line with leading serial OR stripped trailing rate/amount columns
  if (hasLeadingSerial || strippedCount > 0) {
    const trailingBareNumberRegex = /^(.+?)\s+(\d+(?:,\d{2,3})*)$/
    match = withoutPrices.match(trailingBareNumberRegex)
    if (match) {
      const productName = cleanProductName(match[1])
      const quantity = parsePositiveNumber(match[2])
      if (isValidProductName(productName) && quantity !== null) {
        return { productName, quantity, unit: null }
      }
    }
  }

  return null
}

function isContinuationLine(line) {
  if (!line || line.length < 2 || line.length > 80) return false
  if (!/[a-zA-Z]{2,}/.test(line)) return false
  if (/^\d{1,3}(?:[.)]\s+|\s+)/.test(line)) return false
  if (/\d{1,3}(?:,\d{2,3})*\.\d{2}/.test(line)) return false
  if (/[₹$€£%]/.test(line)) return false
  if (/^[^\w-]/.test(line)) return false
  if (isSkippableLine(line)) return false
  // Lines like "For Women 30 ml", "- 100ml", "Shampoo 200ml", "Consent Gift Set Perfume For Women 3 X 30Ml"
  return true
}

/**
 * Group PDF.js text items into top-to-bottom text lines using Y-coordinate clustering
 * and X-coordinate ordering, preserving column gaps with double spaces.
 */
export function groupTextItemsIntoLines(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return []
  }

  const normalized = []
  for (const item of items) {
    if (
      !item ||
      typeof item.str !== 'string' ||
      item.str.trim() === '' ||
      !Array.isArray(item.transform) ||
      item.transform.length < 6
    ) {
      continue
    }

    const x = Number(item.transform[4])
    const y = Number(item.transform[5])
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue

    const scaleX = Math.hypot(Number(item.transform[0]) || 0, Number(item.transform[1]) || 0)
    const height = Number.isFinite(item.height) && item.height > 0 ? item.height : null
    const width = Number.isFinite(item.width) && item.width >= 0 ? item.width : null

    normalized.push({
      str: item.str,
      x,
      y,
      width,
      height,
      scaleX,
    })
  }

  if (normalized.length === 0) {
    return []
  }

  normalized.sort((a, b) => {
    if (Math.abs(b.y - a.y) > Y_TOLERANCE_PT) {
      return b.y - a.y
    }
    return a.x - b.x
  })

  const rows = []
  for (const item of normalized) {
    const lastRow = rows[rows.length - 1]
    if (lastRow && Math.abs(item.y - lastRow.y) <= Y_TOLERANCE_PT) {
      lastRow.items.push(item)
    } else {
      rows.push({ y: item.y, items: [item] })
    }
  }

  const lines = []
  for (const row of rows) {
    row.items.sort((a, b) => a.x - b.x)

    let line = row.items[0].str
    for (let i = 1; i < row.items.length; i += 1) {
      const prev = row.items[i - 1]
      const curr = row.items[i]

      const fontSize = prev.height || (prev.scaleX > 3 ? prev.scaleX : 10)
      const prevWidth = prev.width !== null ? prev.width : prev.str.length * fontSize * 0.5
      const gap = curr.x - (prev.x + prevWidth)

      if (gap > Math.max(fontSize * 0.9, 10)) {
        line = `${line.trimEnd()}  ${curr.str.trimStart()}`
      } else if (gap > Math.max(fontSize * 0.18, 1.5)) {
        if (!line.endsWith(' ') && !curr.str.startsWith(' ')) {
          line = `${line} ${curr.str}`
        } else {
          line = `${line}${curr.str}`
        }
      } else {
        line = `${line}${curr.str}`
      }
    }

    const trimmed = line.trim()
    if (trimmed) {
      lines.push(trimmed)
    }
  }

  return lines
}

/**
 * Parse invoice text or grouped lines across varied table and suffix layouts into
 * structured `{ id, rawLine, productName, quantity, unit }` line items.
 */
export function parseInvoiceLines(linesOrText) {
  const rawLines = Array.isArray(linesOrText)
    ? linesOrText
    : typeof linesOrText === 'string'
      ? linesOrText.split(/\r?\n/)
      : []

  const items = []
  let canAppendContinuation = false

  for (const entry of rawLines) {
    if (typeof entry !== 'string') continue
    const line = entry.trim()

    if (!line) {
      canAppendContinuation = false
      continue
    }

    // Stop before secondary e-Way Bill / tax summary sections if primary invoice items were already extracted
    if (
      items.length > 0 &&
      (SECONDARY_SECTION_MARKER_REGEX.test(line) || INVOICE_FOOTER_MARKER_REGEX.test(line))
    ) {
      break
    }

    if (isSkippableLine(line)) {
      canAppendContinuation = false
      continue
    }

    const parsed = parseColumnizedLine(line) || parseSuffixPatterns(line)
    if (parsed) {
      items.push({
        id: `item-${items.length + 1}`,
        rawLine: line,
        productName: parsed.productName,
        quantity: parsed.quantity,
        unit: parsed.unit ?? null,
      })
      canAppendContinuation = true
      continue
    }

    if (canAppendContinuation && items.length > 0 && isContinuationLine(line)) {
      const lastItem = items[items.length - 1]
      lastItem.productName = `${lastItem.productName} ${line}`.replace(/\s+/g, ' ').trim()
      lastItem.rawLine = `${lastItem.rawLine} ${line}`
    } else {
      canAppendContinuation = false
    }
  }

  return items
}
