import test from 'node:test'
import assert from 'node:assert/strict'
import { groupTextItemsIntoLines, parseInvoiceLines } from '../src/services/invoiceParser.js'

test('groupTextItemsIntoLines clusters by Y tolerance, orders by X, and double-spaces column gaps', () => {
  const items = [
    // Line 1 (y ~ 700, within 3pt tolerance, out-of-order X)
    { str: '144 pcs', transform: [10, 0, 0, 10, 320, 700], width: 35, height: 10 },
    { str: '1', transform: [10, 0, 0, 10, 40, 701.5], width: 6, height: 10 },
    { str: 'Freeskin', transform: [10, 0, 0, 10, 80, 700.5], width: 40, height: 10 },
    { str: 'Scrub', transform: [10, 0, 0, 10, 124, 699.5], width: 28, height: 10 },
    // Line 2 (y = 680, well outside 3pt tolerance)
    { str: '2', transform: [10, 0, 0, 10, 40, 680], width: 6, height: 10 },
    { str: 'Vitamin C Serum', transform: [10, 0, 0, 10, 80, 680], width: 80, height: 10 },
    { str: '120 pcs', transform: [10, 0, 0, 10, 320, 680], width: 35, height: 10 },
    // Ignored invalid/blank items
    { str: '   ', transform: [10, 0, 0, 10, 10, 660], width: 10, height: 10 },
    null,
  ]

  const lines = groupTextItemsIntoLines(items)
  assert.deepEqual(lines, [
    '1  Freeskin Scrub  144 pcs',
    '2  Vitamin C Serum  120 pcs',
  ])
  assert.deepEqual(groupTextItemsIntoLines([]), [])
})

test('parseInvoiceLines parses pipe, tab, and multi-space delimited tables', () => {
  const text = [
    'Sl | Description | Qty | Rate | Amount',
    '1 | Freeskin Korean Glass Scrub | 144 pcs | 120.00 | 17280.00',
    '2\tLa French Vitamin C Serum\t120 pcs\t95.00\t11400.00',
    '3  Hydra Matte Sunscreen 50g  48  150.00  7200.00',
  ].join('\n')

  const items = parseInvoiceLines(text)
  assert.equal(items.length, 3)

  assert.deepEqual(items[0], {
    id: 'item-1',
    rawLine: '1 | Freeskin Korean Glass Scrub | 144 pcs | 120.00 | 17280.00',
    productName: 'Freeskin Korean Glass Scrub',
    quantity: 144,
    unit: 'pcs',
  })
  assert.deepEqual(items[1], {
    id: 'item-2',
    rawLine: '2\tLa French Vitamin C Serum\t120 pcs\t95.00\t11400.00',
    productName: 'La French Vitamin C Serum',
    quantity: 120,
    unit: 'pcs',
  })
  assert.deepEqual(items[2], {
    id: 'item-3',
    rawLine: '3  Hydra Matte Sunscreen 50g  48  150.00  7200.00',
    productName: 'Hydra Matte Sunscreen 50g',
    quantity: 48,
    unit: null,
  })
})

test('parseInvoiceLines parses dash, multiplier (x/×/*), and (Qty: ...) suffix patterns', () => {
  const text = [
    'Aloe Vera Gel 200ml - 60 pcs',
    'Rose Toner 100ml - 36',
    'Charcoal Peel Mask x 48',
    'Lavender Body Mist × 24 pcs',
    'Matte Kajal Pencil * 96',
    'Lip Balm Strawberry (Qty: 120 pcs)',
    'Green Tea Mist Qty: 72 pcs',
  ].join('\n')

  const items = parseInvoiceLines(text)
  assert.equal(items.length, 7)

  assert.equal(items[0].productName, 'Aloe Vera Gel 200ml')
  assert.equal(items[0].quantity, 60)
  assert.equal(items[0].unit, 'pcs')

  assert.equal(items[1].productName, 'Rose Toner 100ml')
  assert.equal(items[1].quantity, 36)
  assert.equal(items[1].unit, null)

  assert.equal(items[2].productName, 'Charcoal Peel Mask')
  assert.equal(items[2].quantity, 48)

  assert.equal(items[3].productName, 'Lavender Body Mist')
  assert.equal(items[3].quantity, 24)
  assert.equal(items[3].unit, 'pcs')

  assert.equal(items[4].productName, 'Matte Kajal Pencil')
  assert.equal(items[4].quantity, 96)

  assert.equal(items[5].productName, 'Lip Balm Strawberry')
  assert.equal(items[5].quantity, 120)
  assert.equal(items[5].unit, 'pcs')

  assert.equal(items[6].productName, 'Green Tea Mist')
  assert.equal(items[6].quantity, 72)
  assert.equal(items[6].unit, 'pcs')
})

test('parseInvoiceLines handles GST Tax Invoice lines, wrapped descriptions, barcodes, metadata, and ignores secondary e-Way Bill sections', () => {
  const lines = [
    'Tax Invoice',
    'Ack No. 112233445566778',
    'State Name : Maharashtra, Code : 27',
    'GSTIN: 27ABCDE1234F1Z5',
    'Sl Description of Goods HSN/SAC GST Rate MRP Qty Rate Amount',
    '1 La French Cuddle Perfume Scent 33059090 18 % 299.00/pcs 576 pcs 190.68 pcs 1,09,831.68',
    'For Women 30 ml',
    '8904380404903',
    '2 Freeskin Korean Glass Scrub 33049990 18 % 249.00/pcs 144 pcs 120.00 pcs 17,280.00',
    'Total 720 pcs 1,27,111.68',
    '1. e-Way Bill Details',
    '3. Goods Details',
    '1 Duplicate Item From Eway Bill 33059090 18 % 576 pcs 100.00 57,600.00',
  ]

  const items = parseInvoiceLines(lines)
  assert.equal(items.length, 2)

  assert.equal(items[0].productName, 'La French Cuddle Perfume Scent For Women 30 ml')
  assert.equal(items[0].quantity, 576)
  assert.equal(items[0].unit, 'pcs')

  assert.equal(items[1].productName, 'Freeskin Korean Glass Scrub')
  assert.equal(items[1].quantity, 144)
  assert.equal(items[1].unit, 'pcs')
})

test('parseInvoiceLines skips lines without quantities and never invents quantities', () => {
  const lines = [
    'Product without qty',
    'Another random descriptive line only',
    'Freeskin Korean Glass Scrub - 144 pcs',
  ]

  const items = parseInvoiceLines(lines)
  assert.equal(items.length, 1)
  assert.equal(items[0].productName, 'Freeskin Korean Glass Scrub')
  assert.equal(items[0].quantity, 144)
})
