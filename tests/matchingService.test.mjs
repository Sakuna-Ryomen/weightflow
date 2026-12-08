import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeText, matchInvoiceItems } from '../src/services/matchingService.js'

test('normalizeText normalizes case, punctuation, spaced units, and cosmetic plurals/typos', () => {
  assert.equal(normalizeText('Hydra-Gel  250 mL'), normalizeText('Hydra Gel 250ml'))
  assert.equal(normalizeText('Sunscreen 20 gm'), normalizeText('Sunscreen 20g'))
  assert.equal(normalizeText('Body Sprays'), normalizeText('Body Spray'))
  assert.equal(normalizeText('Luxury Parfume'), normalizeText('Luxury Perfume'))
  assert.equal(normalizeText('Fresh Deodrant'), normalizeText('Fresh Deodorant'))
  assert.equal(normalizeText(null), '')
})

test('matchInvoiceItems returns exact match with confidence 1 and matchType exact', () => {
  const catalog = [
    { id: 1, product_name: 'Freeskin Korean Glass Scrub 200g', weight: 16, qty: 72 },
    { id: 2, product_name: 'La French Vitamin C Serum 30ml', weight: 3, qty: 24 },
  ]

  const results = matchInvoiceItems(
    [{ id: 'item-1', productName: 'Freeskin Korean Glass Scrub 200g', quantity: 144 }],
    catalog,
  )

  assert.equal(results.length, 1)
  assert.equal(results[0].status, 'matched')
  assert.equal(results[0].matchType, 'exact')
  assert.equal(results[0].confidence, 1)
  assert.equal(results[0].needsConfirmation, false)
  assert.equal(results[0].matchedProductId, 1)
  assert.equal(results[0].matchedProduct.id, 1)
})

test('matchInvoiceItems matches across spaced units, plurals, and cosmetic spelling variants', () => {
  const catalog = [
    { id: 10, product_name: 'Aloe Vera Gel 250ml', weight: 12, qty: 48 },
    { id: 11, product_name: 'Matte Lip Balm 20g', weight: 2, qty: 24 },
    { id: 12, product_name: 'Fresh Deodorant Body Spray 150ml', weight: 8, qty: 36 },
    { id: 13, product_name: 'Velvet Perfume 50ml', weight: 6, qty: 24 },
  ]

  const extracted = [
    { id: '1', productName: 'Aloe Vera Gel 250 mL', quantity: 48 },
    { id: '2', productName: 'Matte Lip Balm 20 gm', quantity: 24 },
    { id: '3', productName: 'Fresh Deodrant Body Sprays 150ml', quantity: 36 },
    { id: '4', productName: 'Velvet Parfume 50ml', quantity: 24 },
  ]

  const results = matchInvoiceItems(extracted, catalog)
  assert.deepEqual(
    results.map((r) => [r.matchType, r.confidence, r.matchedProductId]),
    [
      ['exact', 1, 10],
      ['exact', 1, 11],
      ['exact', 1, 12],
      ['exact', 1, 13],
    ],
  )
})

test('matchInvoiceItems supports short saved catalog containment as partial match', () => {
  const catalog = [
    { id: 21, product_name: 'La French Cuddle 30ml', weight: 4.5, qty: 48 },
    { id: 22, product_name: 'Freeskin Korean Glass Scrub', weight: 16, qty: 72 },
  ]

  const results = matchInvoiceItems(
    [{ id: '1', productName: 'La French Cuddle Perfume Scent For Women 30 ml', quantity: 576 }],
    catalog,
  )

  assert.equal(results[0].status, 'matched')
  assert.equal(results[0].matchType, 'partial')
  assert.equal(results[0].needsConfirmation, true)
  assert.equal(results[0].matchedProductId, 21)
  assert.ok(results[0].confidence >= 0.85)
})

test('matchInvoiceItems gives saved aliases precedence and ignores orphaned aliases', () => {
  const catalog = [
    { id: 31, product_name: 'La French Oudh 100ml', weight: 10, qty: 24 },
  ]

  const aliases = [
    {
      id: 1,
      alias_raw: 'LF Oudh Luxury Gift Pack',
      alias_normalized: normalizeText('LF Oudh Luxury Gift Pack'),
      product_id: 31,
    },
    {
      id: 2,
      alias_raw: 'Orphaned Legacy Alias',
      alias_normalized: normalizeText('Orphaned Legacy Alias'),
      product_id: 9999,
    },
  ]

  const results = matchInvoiceItems(
    [
      { id: '1', productName: 'LF Oudh Luxury Gift Pack', quantity: 24 },
      { id: '2', productName: 'Orphaned Legacy Alias', quantity: 12 },
    ],
    catalog,
    aliases,
  )

  assert.equal(results[0].status, 'matched')
  assert.equal(results[0].matchType, 'alias')
  assert.equal(results[0].confidence, 1)
  assert.equal(results[0].needsConfirmation, false)
  assert.equal(results[0].matchedProductId, 31)

  assert.equal(results[1].status, 'unmatched')
  assert.equal(results[1].matchedProductId, null)
})

test('matchInvoiceItems enforces strict size-conflict protection (30ml never matches 100ml)', () => {
  const catalog = [
    { id: 41, product_name: 'La French Cuddle 30ml', weight: 4.5, qty: 48 },
  ]

  const results = matchInvoiceItems(
    [{ id: '1', productName: 'La French Cuddle 100ml', quantity: 48 }],
    catalog,
  )

  assert.equal(results[0].matchedProductId, null)
  assert.equal(results[0].matchedProduct, null)
  assert.equal(results[0].status, 'unmatched')
})

test('matchInvoiceItems never auto-selects ambiguous or closely tied candidates', () => {
  const catalog = [
    { id: 51, product_name: 'Glow Serum Rose Variant 30ml', weight: 3, qty: 24 },
    { id: 52, product_name: 'Glow Serum Gold Variant 30ml', weight: 3, qty: 24 },
  ]

  const results = matchInvoiceItems(
    [{ id: '1', productName: 'Glow Serum 30ml', quantity: 24 }],
    catalog,
  )

  assert.equal(results[0].status, 'ambiguous')
  assert.equal(results[0].matchType, 'ambiguous')
  assert.equal(results[0].needsConfirmation, true)
  assert.equal(results[0].matchedProductId, null)
  assert.equal(results[0].matchedProduct, null)
  assert.equal(results[0].candidates.length, 2)
})
