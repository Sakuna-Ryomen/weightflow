import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { groupTextItemsIntoLines, parseInvoiceLines } from './invoiceParser.js'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const MIN_SELECTABLE_TEXT_CHARS = 20
const SCANNED_PDF_ERROR =
  'No selectable text found in this PDF. It appears to be a scanned document, and OCR support is not yet available.'

async function toUint8Array(fileOrBuffer) {
  if (fileOrBuffer instanceof Uint8Array) {
    // Copy into a fresh buffer so PDF.js worker transfer cannot detach the caller's bytes.
    return new Uint8Array(fileOrBuffer)
  }
  if (fileOrBuffer instanceof ArrayBuffer) {
    return new Uint8Array(fileOrBuffer.slice(0))
  }
  if (fileOrBuffer && typeof fileOrBuffer.arrayBuffer === 'function') {
    const buffer = await fileOrBuffer.arrayBuffer()
    return new Uint8Array(buffer)
  }
  throw new Error('Expected a PDF File, ArrayBuffer, or Uint8Array.')
}

/**
 * Extract selectable text lines and parsed invoice items from a PDF offline using PDF.js.
 */
export async function extractInvoiceFromPdf(fileOrBuffer) {
  let pdfDoc = null

  try {
    const data = await toUint8Array(fileOrBuffer)
    const loadingTask = pdfjsLib.getDocument({ data })
    pdfDoc = await loadingTask.promise

    const allLines = []
    for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
      const page = await pdfDoc.getPage(pageNumber)
      const textContent = await page.getTextContent()
      const pageLines = groupTextItemsIntoLines(textContent?.items || [])
      allLines.push(...pageLines)
    }

    const rawText = allLines.join('\n')
    const nonWhitespaceCount = rawText.replace(/\s+/g, '').length

    if (nonWhitespaceCount < MIN_SELECTABLE_TEXT_CHARS) {
      return {
        ok: false,
        isScanned: true,
        error: SCANNED_PDF_ERROR,
      }
    }

    const items = parseInvoiceLines(allLines)

    return {
      ok: true,
      isScanned: false,
      pageCount: pdfDoc.numPages,
      rawText,
      lines: allLines,
      items,
    }
  } catch (error) {
    return {
      ok: false,
      isScanned: false,
      error: error instanceof Error ? error.message : 'Failed to extract text from PDF.',
    }
  } finally {
    if (pdfDoc && typeof pdfDoc.destroy === 'function') {
      try {
        await pdfDoc.destroy()
      } catch {
        // Ignore cleanup errors after extraction completes.
      }
    }
  }
}

export { groupTextItemsIntoLines, parseInvoiceLines }
