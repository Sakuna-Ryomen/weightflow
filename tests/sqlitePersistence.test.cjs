const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const ExcelJS = require('exceljs')

const { initDatabase, getDatabase, closeDatabase } = require('../electron/database/db')
const {
  listProducts,
  searchProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  listAliases,
  upsertAliases,
  bulkImportProducts,
} = require('../electron/services/productService')
const { parseProductsSpreadsheet } = require('../electron/services/productImportService')
const {
  listConversations,
  searchConversations,
  createConversation,
  getConversation,
  renameConversation,
  deleteConversation,
  addMessage,
} = require('../electron/services/conversationService')
const { saveCalculationSnapshot } = require('../electron/services/calculationHistoryService')
const { getAttachmentsDir, saveInvoiceAttachment } = require('../electron/services/invoiceService')

async function withTempWorkspace(fn) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'weightflow-sqlite-test-'))
  const dbPath = path.join(tmpDir, 'weightflow.db')
  try {
    initDatabase({ dbPath })
    await fn({ tmpDir, dbPath })
  } finally {
    closeDatabase()
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

test('migrations 001-004 are applied and PRAGMA foreign_keys = ON is active', async () => {
  await withTempWorkspace(async () => {
    const db = getDatabase()
    const migrations = db
      .prepare('SELECT name FROM schema_migrations ORDER BY name ASC')
      .all()
      .map((row) => row.name)

    assert.deepEqual(migrations, [
      '001_init.sql',
      '002_chat_history.sql',
      '003_product_aliases.sql',
      '004_calculation_history.sql',
    ])

    const fkRow = db.prepare('PRAGMA foreign_keys').get()
    assert.equal(fkRow.foreign_keys, 1)

    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC")
      .all()
      .map((row) => row.name)

    for (const expectedTable of [
      'products',
      'conversations',
      'messages',
      'product_aliases',
      'calculation_history',
      'calculation_items',
    ]) {
      assert.ok(tables.includes(expectedTable), `Expected table ${expectedTable} to exist`)
    }
  })
})

test('product CRUD enforces case-insensitive uniqueness and persists across database restarts', async () => {
  await withTempWorkspace(async ({ dbPath }) => {
    const created1 = createProduct({
      product_name: '  Freeskin   Korean Glass Scrub  ',
      weight: 16,
      qty: 72,
    })
    assert.equal(created1.product_name, 'Freeskin Korean Glass Scrub')
    assert.equal(created1.weight, 16)
    assert.equal(created1.qty, 72)

    assert.throws(
      () =>
        createProduct({
          product_name: 'freeskin korean glass scrub',
          weight: 12,
          qty: 48,
        }),
      /already exists/i,
    )

    const created2 = createProduct({
      product_name: 'La French Vitamin C Serum',
      weight: 3,
      qty: 24,
    })

    assert.throws(
      () =>
        updateProduct(created2.id, {
          product_name: 'FREESKIN KOREAN GLASS SCRUB',
          weight: 3,
          qty: 24,
        }),
      /already exists/i,
    )

    const updated = updateProduct(created1.id, {
      product_name: 'Freeskin Korean Glass Scrub 200g',
      weight: 16.5,
      qty: 72,
    })
    assert.equal(updated.product_name, 'Freeskin Korean Glass Scrub 200g')
    assert.equal(updated.weight, 16.5)

    closeDatabase()
    initDatabase({ dbPath })

    const all = listProducts()
    assert.equal(all.length, 2)
    assert.equal(searchProducts('Freeskin').length, 1)
    assert.equal(searchProducts('Freeskin')[0].weight, 16.5)

    const del = deleteProduct(created2.id)
    assert.deepEqual(del, { id: created2.id, deleted: true })
    assert.equal(listProducts().length, 1)
  })
})

test('parseProductsSpreadsheet parses multi-sheet xlsx and csv, and bulkImportProducts supports skip and update modes', async () => {
  await withTempWorkspace(async () => {
    createProduct({ product_name: 'Existing Serum', weight: 3, qty: 24 })

    const workbook = new ExcelJS.Workbook()
    const sheet1 = workbook.addWorksheet('Cosmetics')
    sheet1.addRow(['Product Name', 'Weight (kg)', 'Qty/Box'])
    sheet1.addRow(['Existing Serum', '4.5 kg', '36 pcs'])
    sheet1.addRow(['New Rose Toner', '5 kg', '48 pcs'])
    sheet1.addRow(['Invalid Zero Weight', 0, 12])

    const sheet2 = workbook.addWorksheet('Perfumes')
    sheet2.addRow(['Item', 'Box Weight', 'Pieces Per Box'])
    sheet2.addRow(['New Oud Perfume 30ml', 6.25, 24])
    sheet2.addRow(['New Rose Toner', 5, 48]) // cross-sheet duplicate

    const xlsxBytes = await workbook.xlsx.writeBuffer()
    const parsedXlsx = await parseProductsSpreadsheet({
      fileName: 'catalog.xlsx',
      bytes: xlsxBytes,
    })

    assert.deepEqual(parsedXlsx.sheetNames, ['Cosmetics', 'Perfumes'])
    assert.equal(parsedXlsx.validRows.length, 2)
    assert.equal(parsedXlsx.existingRows.length, 1)
    assert.equal(parsedXlsx.invalidRows.length, 2)
    assert.equal(parsedXlsx.totalRows, 5)

    const skipResult = bulkImportProducts({
      rows: [...parsedXlsx.validRows, ...parsedXlsx.existingRows],
      duplicateMode: 'skip',
    })
    assert.equal(skipResult.inserted, 2)
    assert.equal(skipResult.updated, 0)
    assert.equal(skipResult.skipped, 1)

    const existingAfterSkip = searchProducts('Existing Serum')[0]
    assert.equal(existingAfterSkip.weight, 3)
    assert.equal(existingAfterSkip.qty, 24)

    const updateResult = bulkImportProducts({
      rows: parsedXlsx.existingRows,
      duplicateMode: 'update',
    })
    assert.equal(updateResult.inserted, 0)
    assert.equal(updateResult.updated, 1)
    assert.equal(updateResult.skipped, 0)

    const existingAfterUpdate = searchProducts('Existing Serum')[0]
    assert.equal(existingAfterUpdate.weight, 4.5)
    assert.equal(existingAfterUpdate.qty, 36)

    const csvBytes = Buffer.from('product_name,weight,qty\nCSV Lip Balm,2.5,50\n', 'utf8')
    const parsedCsv = await parseProductsSpreadsheet({
      fileName: 'extra.csv',
      bytes: csvBytes,
    })
    assert.equal(parsedCsv.validRows.length, 1)
    assert.equal(parsedCsv.validRows[0].product_name, 'CSV Lip Balm')
    assert.equal(parsedCsv.validRows[0].weight, 2.5)
    assert.equal(parsedCsv.validRows[0].qty, 50)
  })
})

test('product_aliases upsert, retrieval, and ON DELETE CASCADE on product deletion', async () => {
  await withTempWorkspace(async () => {
    const p1 = createProduct({ product_name: 'La French Cuddle 30ml', weight: 4.5, qty: 48 })
    const p2 = createProduct({ product_name: 'La French Oudh 100ml', weight: 10, qty: 24 })

    const firstUpsert = upsertAliases([
      { alias_raw: 'La French Cuddle Perfume For Women 30 ml', product_id: p1.id },
      { alias_raw: 'La French Cuddle 30ml', product_id: p1.id }, // identical to product_name -> skipped
    ])
    assert.equal(firstUpsert.savedCount, 1)
    assert.equal(firstUpsert.aliases.length, 1)
    assert.equal(firstUpsert.aliases[0].product_id, p1.id)

    // Reassign same normalized alias to p2
    const secondUpsert = upsertAliases([
      { alias_raw: 'La French Cuddle Perfume For Women 30 mL', product_id: p2.id },
    ])
    assert.equal(secondUpsert.savedCount, 1)
    const aliases = listAliases()
    assert.equal(aliases.length, 1)
    assert.equal(aliases[0].product_id, p2.id)
    assert.equal(aliases[0].product_name, 'La French Oudh 100ml')

    deleteProduct(p2.id)
    assert.equal(listAliases().length, 0)

    const rawCount = getDatabase()
      .prepare('SELECT COUNT(*) AS cnt FROM product_aliases')
      .get().cnt
    assert.equal(rawCount, 0)
  })
})

test('conversations support multiple threads, updated_at sorting, search, rename, and cascade delete', async () => {
  await withTempWorkspace(async () => {
    const c1 = createConversation()
    const c2 = createConversation('March Dispatch')
    assert.equal(c1.title, 'New Calculation')

    // Backdate c2 so updated_at ordering is deterministic without sleeping
    getDatabase()
      .prepare("UPDATE conversations SET updated_at = datetime('now', '-60 seconds') WHERE id = ?")
      .run(c2.id)

    const msgRes = addMessage({
      conversation_id: c1.id,
      role: 'user',
      content: 'Process GST invoice',
      auto_title: 'GST-Invoice-101.pdf',
    })
    assert.equal(msgRes.conversation.title, 'GST-Invoice-101.pdf')
    assert.equal(msgRes.message.role, 'user')

    let ordered = listConversations()
    assert.deepEqual(
      ordered.map((c) => c.id),
      [c1.id, c2.id],
    )

    // Backdate c1 slightly, then rename c2 so c2 becomes most recently updated
    getDatabase()
      .prepare("UPDATE conversations SET updated_at = datetime('now', '-30 seconds') WHERE id = ?")
      .run(c1.id)

    const renamed = renameConversation(c2.id, 'March Dispatch Final')
    assert.equal(renamed.title, 'March Dispatch Final')

    ordered = listConversations()
    assert.deepEqual(
      ordered.map((c) => c.id),
      [c2.id, c1.id],
    )

    const searched = searchConversations('gst-invoice')
    assert.equal(searched.length, 1)
    assert.equal(searched[0].id, c1.id)

    deleteConversation(c1.id)
    const remainingMsgs = getDatabase()
      .prepare('SELECT COUNT(*) AS cnt FROM messages WHERE conversation_id = ?')
      .get(c1.id).cnt
    assert.equal(remainingMsgs, 0)
  })
})

test('saveCalculationSnapshot attaches to message, remains immutable after product edits/deletes, and persists across restarts', async () => {
  await withTempWorkspace(async ({ dbPath }) => {
    const prodA = createProduct({ product_name: 'Freeskin Korean Glass Scrub', weight: 16, qty: 72 })
    const prodB = createProduct({ product_name: 'La French Vitamin C Serum', weight: 3, qty: 24 })
    const conv = createConversation()

    const saved = saveCalculationSnapshot({
      conversation_id: conv.id,
      invoice_filename: 'April-Invoice.pdf',
      total_pieces: 264,
      total_boxes: 7,
      total_weight: 47,
      assistant_content: 'Calculated 264 pcs across 7 boxes (47 kg).',
      items: [
        {
          product_id: prodA.id,
          product_name: prodA.product_name,
          extracted_name: 'Freeskin Scrub',
          invoice_qty: 144,
          box_qty: 72,
          box_weight: 16,
        },
        {
          product_id: prodB.id,
          product_name: prodB.product_name,
          extracted_name: 'Vit C Serum',
          invoice_qty: 120,
          box_qty: 24,
          box_weight: 3,
        },
      ],
    })

    assert.equal(saved.conversation.title, 'April-Invoice.pdf')
    assert.equal(saved.calculation.total_pieces, 264)
    assert.equal(saved.calculation.total_boxes, 7)
    assert.equal(saved.calculation.total_weight, 47)

    // Mutate catalog: edit prodA and delete prodB
    updateProduct(prodA.id, {
      product_name: 'Freeskin Renamed Product',
      weight: 99,
      qty: 10,
    })
    deleteProduct(prodB.id)

    // Reopen database to verify disk persistence and snapshot immutability
    closeDatabase()
    initDatabase({ dbPath })

    const loadedConv = getConversation(conv.id)
    assert.equal(loadedConv.messages.length, 1)
    const msg = loadedConv.messages[0]
    assert.ok(msg.calculation)
    assert.equal(msg.calculation.invoice_filename, 'April-Invoice.pdf')
    assert.equal(msg.calculation.total_pieces, 264)
    assert.equal(msg.calculation.total_boxes, 7)
    assert.equal(msg.calculation.total_weight, 47)
    assert.equal(msg.calculation.items.length, 2)

    assert.equal(msg.calculation.items[0].product_name, 'Freeskin Korean Glass Scrub')
    assert.equal(msg.calculation.items[0].box_qty, 72)
    assert.equal(msg.calculation.items[0].box_weight, 16)
    assert.equal(msg.calculation.items[0].required_boxes, 2)
    assert.equal(msg.calculation.items[0].total_weight, 32)

    assert.equal(msg.calculation.items[1].product_id, null)
    assert.equal(msg.calculation.items[1].product_name, 'La French Vitamin C Serum')
    assert.equal(msg.calculation.items[1].box_qty, 24)
    assert.equal(msg.calculation.items[1].box_weight, 3)
    assert.equal(msg.calculation.items[1].required_boxes, 5)
    assert.equal(msg.calculation.items[1].total_weight, 15)

    // Deleting conversation cascades to calculation_history and calculation_items
    deleteConversation(conv.id)
    const db = getDatabase()
    assert.equal(db.prepare('SELECT COUNT(*) AS cnt FROM calculation_history').get().cnt, 0)
    assert.equal(db.prepare('SELECT COUNT(*) AS cnt FROM calculation_items').get().cnt, 0)
  })
})

test('saveCalculationSnapshot recomputes proportional partial-box weights to 2 decimal places', async () => {
  await withTempWorkspace(async () => {
    const prod = createProduct({ product_name: 'Mancode Face Wash 100ml', weight: 8, qty: 72 })
    const conv = createConversation()

    const saved = saveCalculationSnapshot({
      conversation_id: conv.id,
      invoice_filename: 'Partial-Box-Invoice.pdf',
      total_pieces: 48,
      total_boxes: 1,
      total_weight: 5.33,
      items: [
        {
          product_id: prod.id,
          product_name: prod.product_name,
          extracted_name: 'Mancode Face Wash 100 ml',
          invoice_qty: 48,
          box_qty: 72,
          box_weight: 8,
        },
      ],
    })

    assert.equal(saved.calculation.total_pieces, 48)
    assert.equal(saved.calculation.total_boxes, 1)
    assert.equal(saved.calculation.total_weight, 5.33)
    assert.equal(saved.calculation.items[0].required_boxes, 1)
    assert.equal(saved.calculation.items[0].total_weight, 5.33)
  })
})

test('saveInvoiceAttachment validates %PDF header, .pdf extension, and temp directory containment', async () => {
  await withTempWorkspace(async ({ tmpDir }) => {
    const validPdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n', 'ascii')
    const saved = saveInvoiceAttachment(
      {
        fileName: 'Invoice #101.pdf',
        bytes: validPdfBytes,
      },
      { baseDir: tmpDir },
    )

    const expectedDir = path.resolve(getAttachmentsDir(tmpDir))
    const rel = path.relative(expectedDir, saved.attachment_path)
    assert.ok(rel && !rel.startsWith('..') && !path.isAbsolute(rel))
    assert.equal(saved.attachment_name, 'Invoice_101.pdf')
    assert.ok(fs.existsSync(saved.attachment_path))

    assert.throws(
      () =>
        saveInvoiceAttachment(
          { fileName: 'corrupt.pdf', bytes: Buffer.from('NOT_A_PDF_FILE', 'ascii') },
          { baseDir: tmpDir },
        ),
      /missing %PDF header/i,
    )

    assert.throws(
      () =>
        saveInvoiceAttachment(
          { fileName: 'notes.txt', bytes: validPdfBytes },
          { baseDir: tmpDir },
        ),
      /Only PDF attachments/i,
    )

    assert.throws(
      () =>
        saveInvoiceAttachment(
          { fileName: '../escape.pdf', bytes: validPdfBytes },
          { baseDir: tmpDir },
        ),
      /Path traversal is not allowed/i,
    )
  })
})
