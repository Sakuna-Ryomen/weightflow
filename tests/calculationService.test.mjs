import test from 'node:test'
import assert from 'node:assert/strict'
import {
  roundWeight,
  calculateProductLine,
  calculateInvoiceTotals,
} from '../src/services/calculationService.js'

test('roundWeight rounds cleanly to 2 decimal places without IEEE-754 float drift', () => {
  assert.equal(roundWeight(0.1 + 0.2), 0.3)
  assert.equal(roundWeight(3 * 0.3), 0.9)
  assert.equal(roundWeight(0.35 * 3), 1.05)
  assert.equal(roundWeight(1.005), 1.01)
  assert.equal(roundWeight(1.375), 1.38)
  assert.equal(roundWeight(5.333333), 5.33)
  assert.equal(roundWeight(-0), 0)
  assert.throws(() => roundWeight(NaN), /finite number/i)
  assert.throws(() => roundWeight(Infinity), /finite number/i)
  assert.throws(() => roundWeight('1.5'), /finite number/i)
})

test('calculateProductLine and calculateInvoiceTotals match exact prompt examples', () => {
  const freeskin = { id: 1, product_name: 'Freeskin Korean Glass Scrub', qty: 72, weight: 16 }
  const serum = { id: 2, product_name: 'La French Vitamin C Serum', qty: 24, weight: 3 }

  const line1 = calculateProductLine({
    product: freeskin,
    invoiceQuantity: 144,
    extractedName: 'Freeskin Scrub',
  })
  assert.deepEqual(line1, {
    product_id: 1,
    product_name: 'Freeskin Korean Glass Scrub',
    extracted_name: 'Freeskin Scrub',
    invoice_qty: 144,
    box_qty: 72,
    required_boxes: 2,
    box_weight: 16,
    total_weight: 32,
  })

  const line2 = calculateProductLine({
    product: serum,
    invoiceQuantity: 120,
  })
  assert.deepEqual(line2, {
    product_id: 2,
    product_name: 'La French Vitamin C Serum',
    extracted_name: 'La French Vitamin C Serum',
    invoice_qty: 120,
    box_qty: 24,
    required_boxes: 5,
    box_weight: 3,
    total_weight: 15,
  })

  const totals = calculateInvoiceTotals([
    { product: freeskin, quantity: 144, extractedName: 'Freeskin Scrub' },
    { matchedProduct: serum, invoice_qty: 120, productName: 'La French Vitamin C Serum' },
  ])

  assert.equal(totals.items.length, 2)
  assert.equal(totals.total_pieces, 264)
  assert.equal(totals.total_boxes, 7)
  assert.equal(totals.total_weight, 47)
})

test('calculateProductLine keeps whole ceiling boxes and scales weight proportionally', () => {
  const product = { id: 10, product_name: 'Test Balm', qty: 24, weight: 2.5 }

  const tenPcs = calculateProductLine({ product, invoiceQuantity: 10 })
  assert.equal(tenPcs.required_boxes, 1)
  assert.equal(tenPcs.total_weight, 1.04)

  const twentyFivePcs = calculateProductLine({ product, invoiceQuantity: 25 })
  assert.equal(twentyFivePcs.required_boxes, 2)
  assert.equal(twentyFivePcs.total_weight, 2.6)
})

test('calculateProductLine and calculateInvoiceTotals scale partial-box weights accurately to 2 decimals', () => {
  const faceWash = { id: 30, product_name: 'Mancode Face Wash 100ml', qty: 72, weight: 8 }
  const spray = { id: 31, product_name: 'Hair Pure Removal Spray 200ml', qty: 48, weight: 12 }
  const nightCream = { id: 32, product_name: 'Freeskin Night Repair Cream 50gm', qty: 144, weight: 11 }

  const halfBox = calculateProductLine({ product: faceWash, invoiceQuantity: 36 })
  assert.equal(halfBox.required_boxes, 1)
  assert.equal(halfBox.total_weight, 4)

  const twoThirdsBox = calculateProductLine({ product: faceWash, invoiceQuantity: 48 })
  assert.equal(twoThirdsBox.required_boxes, 1)
  assert.equal(twoThirdsBox.total_weight, 5.33)

  const halfSpray = calculateProductLine({ product: spray, invoiceQuantity: 24 })
  assert.equal(halfSpray.required_boxes, 1)
  assert.equal(halfSpray.total_weight, 6)

  const partialCream = calculateProductLine({ product: nightCream, invoiceQuantity: 18 })
  assert.equal(partialCream.required_boxes, 1)
  assert.equal(partialCream.total_weight, 1.38)

  const totals = calculateInvoiceTotals([
    { product: faceWash, quantity: 48 },
    { product: spray, quantity: 24 },
    { product: nightCream, quantity: 18 },
  ])
  assert.equal(totals.total_pieces, 90)
  assert.equal(totals.total_boxes, 3)
  assert.equal(totals.total_weight, 12.71)
})

test('calculateInvoiceTotals handles decimal box weights cleanly without float drift', () => {
  const productA = { id: 11, product_name: 'Mini Oil', qty: 10, weight: 0.35 }
  const productB = { id: 12, product_name: 'Travel Gel', qty: 10, weight: 0.1 }
  const productC = { id: 13, product_name: 'Lip Tint', qty: 10, weight: 0.2 }

  const lineA = calculateProductLine({ product: productA, invoiceQuantity: 25 })
  assert.equal(lineA.required_boxes, 3)
  assert.equal(lineA.total_weight, 0.88)

  const floatSumTotals = calculateInvoiceTotals([
    { product: productB, quantity: 10 },
    { product: productC, quantity: 10 },
  ])
  assert.equal(floatSumTotals.total_pieces, 20)
  assert.equal(floatSumTotals.total_boxes, 2)
  assert.equal(floatSumTotals.total_weight, 0.3)
})

test('calculateProductLine accepts valid numeric string quantities and rejects invalid ones', () => {
  const product = { id: 20, product_name: 'Face Wash', qty: 24, weight: 6 }

  const fromString = calculateProductLine({ product, invoiceQuantity: ' 48 ' })
  assert.equal(fromString.invoice_qty, 48)
  assert.equal(fromString.required_boxes, 2)
  assert.equal(fromString.total_weight, 12)

  const invalidQuantities = ['12.5', '0', '-5', 'abc', '', '   ', null, undefined, NaN, 0, -5, 12.5]
  for (const badQty of invalidQuantities) {
    assert.throws(
      () => calculateProductLine({ product, invoiceQuantity: badQty }),
      /Invalid invoice quantity/i,
      `Expected quantity ${String(badQty)} to be rejected`,
    )
  }
})

test('calculateProductLine and calculateInvoiceTotals reject invalid product configs and empty rows', () => {
  assert.throws(() => calculateProductLine({ product: null, invoiceQuantity: 10 }), /required/i)
  assert.throws(
    () => calculateProductLine({ product: { product_name: '   ', qty: 10, weight: 1 }, invoiceQuantity: 10 }),
    /Product name is required/i,
  )
  assert.throws(
    () => calculateProductLine({ product: { product_name: 'Item', qty: 10, weight: 0 }, invoiceQuantity: 10 }),
    /Invalid box weight/i,
  )
  assert.throws(
    () => calculateProductLine({ product: { product_name: 'Item', qty: 10, weight: -2 }, invoiceQuantity: 10 }),
    /Invalid box weight/i,
  )
  assert.throws(
    () => calculateProductLine({ product: { product_name: 'Item', qty: 0, weight: 2 }, invoiceQuantity: 10 }),
    /Invalid box quantity/i,
  )
  assert.throws(
    () => calculateProductLine({ product: { product_name: 'Item', qty: 10.5, weight: 2 }, invoiceQuantity: 10 }),
    /Invalid box quantity/i,
  )

  assert.throws(() => calculateInvoiceTotals([]), /At least one product row/i)
  assert.throws(() => calculateInvoiceTotals(null), /At least one product row/i)
  assert.throws(() => calculateInvoiceTotals([null]), /must be an object/i)
})
