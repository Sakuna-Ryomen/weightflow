# PRD: WeightFlow (Desktop Invoice Processing & Product Weight Calculator)

> Offline-first Windows desktop application (React + Vite + Tailwind CSS + JavaScript + Electron + SQLite + PDF.js). Execute one stage/task per Ralph Loop iteration with backpressure validation (`npm run lint`, `npm run build`, and tests).

## Task 1: Stage 1 — Project Foundation (COMPLETED)
Initialize React + Vite (JavaScript), Tailwind CSS v4, Lucide icons, Electron `main.js` + sandboxed `preload.js`, collapsible light-themed sidebar, Chat empty state, reusable UI components, and navigation across Chat, Products, and Settings.
- Verified with `npm run lint` (0 warnings, 0 errors) and `npm run build`.

## Task 2: Stage 2 — SQLite Database & Product Master Service (COMPLETED)
Implement SQLite (`node:sqlite` built into Electron 45), `electron/database/db.js`, `electron/database/schema.sql`, `electron/database/migrations/001_init.sql`, and `electron/services/productService.js` storing `weightflow.db` inside `app.getPath('userData')` with `PRAGMA foreign_keys = ON`.
- Expose secure IPC handlers for `products:list`, `products:create`, `products:update`, `products:delete`, and `products:search`.
- Enforce unique `product_name`, positive decimal `weight`, and positive integer `qty`.

## Task 3: Stage 2 — Product Master UI (COMPLETED)
Implement `src/pages/ProductsPage.jsx` and `src/components/products/ProductFormDialog.jsx` with Add, Edit, Delete (confirmation dialog), Search, validation feedback, toast notifications, and persistence across app restarts.

## Task 4: Stage 3 — Persistent Chat History (COMPLETED)
Create `conversations` and `messages` tables in SQLite plus `electron/services/conversationService.js` and IPC handlers.
- Implement persistent New Chat, Recent Chats (sorted by `updated_at`), Rename, Delete, Search, and automatic title generation across restarts.

## Task 5: Stage 4 — PDF Upload & Text Extraction (COMPLETED)
Integrate `pdfjs-dist` (`src/services/pdfService.js`, `src/services/invoiceParser.js`) and managed attachment storage (`electron/services/invoiceService.js`) under `app.getPath('userData')`.
- Support digital PDF text extraction with local offline worker and show a clear message for scanned PDFs when selectable text is absent.

## Task 6: Stage 4 — Invoice Line-Item Parsing & Product Matching (COMPLETED)
Build an adaptable invoice parser and normalized product matching (`src/services/matchingService.js`) against SQLite products, flagging unmatched/ambiguous items for manual dropdown selection (`src/components/invoice/InvoiceReviewCard.jsx`) and quantity review before calculation.

## Task 7: Stage 5 — Deterministic Calculation Engine & Snapshots (COMPLETED)
Implement `src/services/calculationService.js` (`Required Boxes = Math.ceil(Invoice Quantity / Quantity Per Box)`, `Total Weight = Required Boxes * Weight Per Box`), grand totals, numeric validation, chat result tables (`CalculationResultCard.jsx`), and immutable `calculation_history` / `calculation_items` snapshots in SQLite.

## Task 8: Stage 6 — Testing, Edge Cases & Windows Packaging (COMPLETED)
Add automated unit & Electron SQLite persistence tests (`tests/`, `scripts/run-tests.cjs`, `npm test`), polish error recovery (`ErrorBoundary.jsx`) and Vite chunk splitting, and configure Windows installer packaging (`electron-builder.yml`, `npm run build:dir`, `npm run build:win`).

