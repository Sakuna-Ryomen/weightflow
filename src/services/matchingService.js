const STRONG_PARTIAL_THRESHOLD = 0.85
const MIN_CANDIDATE_GAP = 0.2
const AMBIGUOUS_THRESHOLD = 0.5
const MAX_CANDIDATES = 3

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

const SIZE_TOKEN_REGEX = /^\d+(?:\.\d+)?(?:ml|g|kg|l)$/

function canonicalizeToken(token) {
  if (!token) return ''
  if (WORD_CANONICAL_MAP.has(token)) {
    return WORD_CANONICAL_MAP.get(token)
  }

  // Normalize simple plural trailing 's' on alphabetic words >= 5 chars (e.g., "drops" -> "drop")
  if (token.length >= 5 && /^[a-z]+$/.test(token) && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1)
  }

  return token
}

/**
 * Normalize product names for comparison:
 * - lowercase and replace common punctuation with spaces
 * - merge spaced volume/weight units (e.g. "250 mL" -> "250ml", "20 gm" -> "20g")
 * - normalize common cosmetics plurals and spelling variants
 */
export function normalizeText(str) {
  if (typeof str !== 'string') return ''

  let cleaned = str
    .toLowerCase()
    .replace(/[-_.,/()&:+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  // Merge spaced measurement units like "250 ml", "20 gm", "50 g"
  cleaned = cleaned.replace(
    /\b(\d+(?:\.\d+)?)\s*(mls?|gms?|grams?|kgs?|ltrs?|litres?|liters?|g|l)\b/g,
    (_m, num, unit) => `${num}${SIZE_UNIT_MAP.get(unit) || unit}`,
  )

  // Normalize attached measurement units like "20gm" -> "20g", "250mls" -> "250ml"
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

function roundScore(value) {
  return Math.round(value * 1000) / 1000
}

function levenshteinDistance(a, b) {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length

  const prev = new Array(b.length + 1)
  const curr = new Array(b.length + 1)

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost)
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j]
    }
  }

  return prev[b.length]
}

function tokenSimilarity(a, b) {
  if (a === b) return 1
  if (a.length < 4 || b.length < 4) return 0
  // Never fuzzy-match numeric or size tokens (e.g., 30ml vs 100ml must remain distinct)
  if (/\d/.test(a) || /\d/.test(b)) return 0

  const maxLen = Math.max(a.length, b.length)
  const dist = levenshteinDistance(a, b)
  const sim = 1 - dist / maxLen
  if (dist <= 2 && sim >= 0.72) {
    return sim
  }
  return 0
}

function extractSizeTokens(tokens) {
  return tokens.filter((t) => SIZE_TOKEN_REGEX.test(t))
}

function hasConflictingSizes(qTokens, cTokens) {
  const qSizes = extractSizeTokens(qTokens)
  const cSizes = extractSizeTokens(cTokens)
  if (qSizes.length === 0 || cSizes.length === 0) return false
  const cSet = new Set(cSizes)
  return !qSizes.some((size) => cSet.has(size))
}

function computeSimilarity(normQuery, normCandidate) {
  if (!normQuery || !normCandidate) return 0
  if (normQuery === normCandidate) return 1

  const compactQuery = normQuery.replace(/\s+/g, '')
  const compactCandidate = normCandidate.replace(/\s+/g, '')
  if (compactQuery && compactQuery === compactCandidate) {
    return 0.98
  }

  const qTokens = normQuery.split(' ').filter(Boolean)
  const cTokens = normCandidate.split(' ').filter(Boolean)
  if (qTokens.length === 0 || cTokens.length === 0) return 0

  const pairs = []
  for (let qi = 0; qi < qTokens.length; qi += 1) {
    for (let ci = 0; ci < cTokens.length; ci += 1) {
      const sim = tokenSimilarity(qTokens[qi], cTokens[ci])
      if (sim > 0) {
        pairs.push({ qi, ci, sim })
      }
    }
  }

  pairs.sort((a, b) => b.sim - a.sim)

  const usedQ = new Set()
  const usedC = new Set()
  let matchedWeight = 0

  for (const pair of pairs) {
    if (usedQ.has(pair.qi) || usedC.has(pair.ci)) continue
    usedQ.add(pair.qi)
    usedC.add(pair.ci)
    matchedWeight += pair.sim
  }

  const tokenDice = (2 * matchedWeight) / (qTokens.length + cTokens.length)
  const candidateCoverage = matchedWeight / cTokens.length
  const queryCoverage = matchedWeight / qTokens.length

  if (hasConflictingSizes(qTokens, cTokens)) {
    return roundScore(tokenDice * 0.25)
  }

  // If 100% of the saved product's tokens (or query tokens) match cleanly, reward containment
  if (candidateCoverage >= 0.99 || queryCoverage >= 0.99) {
    const bestCoverage = Math.max(candidateCoverage, queryCoverage)
    return roundScore(Math.max(tokenDice, 0.3 * tokenDice + 0.7 * bestCoverage))
  }

  return roundScore(tokenDice)
}

function formatCandidate(entry) {
  return {
    product: entry.product,
    productId: entry.product.id,
    productName: entry.product.product_name,
    score: entry.score,
  }
}

/**
 * Match extracted invoice items against saved catalog products without auto-accepting
 * uncertain or closely tied matches.
 */
export function matchInvoiceItems(extractedItems, savedProducts, savedAliases = []) {
  if (!Array.isArray(extractedItems) || extractedItems.length === 0) {
    return []
  }

  const validProducts = Array.isArray(savedProducts)
    ? savedProducts
        .filter((product) => product && typeof product.product_name === 'string')
        .map((product) => ({
          product,
          normalizedName: normalizeText(product.product_name),
        }))
        .filter((entry) => entry.normalizedName.length > 0)
    : []

  const productsById = new Map()
  for (const entry of validProducts) {
    if (entry.product.id !== undefined && entry.product.id !== null) {
      productsById.set(Number(entry.product.id), entry.product)
    }
  }

  const aliasMap = new Map()
  if (Array.isArray(savedAliases)) {
    for (const alias of savedAliases) {
      if (!alias || typeof alias !== 'object') continue
      const productId = Number(alias.product_id)
      if (!productsById.has(productId)) continue

      const key =
        typeof alias.alias_normalized === 'string' && alias.alias_normalized.trim()
          ? normalizeText(alias.alias_normalized)
          : normalizeText(alias.alias_raw)
      if (key) {
        aliasMap.set(key, productId)
      }
    }
  }

  return extractedItems.map((item) => {
    const queryName = typeof item?.productName === 'string' ? item.productName : ''
    const normQuery = normalizeText(queryName)

    if (!normQuery || validProducts.length === 0) {
      return {
        ...item,
        status: 'unmatched',
        matchType: 'unmatched',
        confidence: 0,
        needsConfirmation: false,
        matchedProductId: null,
        matchedProduct: null,
        candidates: [],
      }
    }

    const exactMatches = validProducts.filter((entry) => entry.normalizedName === normQuery)
    if (exactMatches.length === 1) {
      const matched = exactMatches[0].product
      return {
        ...item,
        status: 'matched',
        matchType: 'exact',
        confidence: 1,
        needsConfirmation: false,
        matchedProductId: matched.id,
        matchedProduct: matched,
        candidates: [formatCandidate({ product: matched, score: 1 })],
      }
    }

    const aliasedProductId = aliasMap.get(normQuery)
    const aliasedProduct =
      aliasedProductId !== undefined ? productsById.get(aliasedProductId) || null : null
    if (aliasedProduct) {
      return {
        ...item,
        status: 'matched',
        matchType: 'alias',
        confidence: 1,
        needsConfirmation: false,
        matchedProductId: aliasedProduct.id,
        matchedProduct: aliasedProduct,
        candidates: [formatCandidate({ product: aliasedProduct, score: 1 })],
      }
    }

    const scored = validProducts
      .map((entry) => ({
        product: entry.product,
        score: computeSimilarity(normQuery, entry.normalizedName),
      }))
      .filter((entry) => entry.score >= AMBIGUOUS_THRESHOLD)
      .sort((a, b) => b.score - a.score)

    if (scored.length === 0) {
      return {
        ...item,
        status: 'unmatched',
        matchType: 'unmatched',
        confidence: 0,
        needsConfirmation: false,
        matchedProductId: null,
        matchedProduct: null,
        candidates: [],
      }
    }

    const topCandidates = scored.slice(0, MAX_CANDIDATES).map(formatCandidate)
    const best = scored[0]
    const second = scored[1] || null
    const gap = second ? best.score - second.score : best.score

    if (best.score >= STRONG_PARTIAL_THRESHOLD && (!second || gap >= MIN_CANDIDATE_GAP)) {
      return {
        ...item,
        status: 'matched',
        matchType: 'partial',
        confidence: best.score,
        needsConfirmation: true,
        matchedProductId: best.product.id,
        matchedProduct: best.product,
        candidates: topCandidates,
      }
    }

    return {
      ...item,
      status: 'ambiguous',
      matchType: 'ambiguous',
      confidence: best.score,
      needsConfirmation: true,
      matchedProductId: null,
      matchedProduct: null,
      candidates: topCandidates,
    }
  })
}
