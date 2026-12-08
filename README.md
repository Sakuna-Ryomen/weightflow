<div align="center">
  <img src="./public/icon.png" alt="WeightFlow Logo" width="88" height="88" />
  <h1>WeightFlow</h1>
  <p><strong>Offline Windows Desktop Invoice Processing &amp; Shipment Weight Calculator</strong></p>
  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Version-1.0.1-2563EB.svg" alt="Version 1.0.1" />
    <img src="https://img.shields.io/badge/Platform-Windows%20x64-0078D6.svg" alt="Windows x64" />
    <img src="https://img.shields.io/badge/Mode-100%25%20Offline-16A34A.svg" alt="100% Offline" />
  </p>
</div>

---

**WeightFlow** is an offline-first Windows desktop application built with **React**, **Vite**, **Tailwind CSS**, and **Electron** for managing product packaging catalogs, extracting line items from text-based PDF invoices, and computing deterministic box counts and total shipment weights.

All parsing, catalog matching, SQLite persistence, and calculations run **100% locally on the user's machine** with zero cloud dependencies, external AI APIs, or telemetry.

---

## Features

- **Local Product Catalog (SQLite)**
  - Store SKUs with **Product Name**, **Pcs / Box**, and **Box Weight (kg)** in a local SQLite database (`weightflow.db` via Node's built-in `node:sqlite`).
  - Case-insensitive unique product enforcement, live catalog search, validation dialogs, and instant editing.
- **Multi-Sheet Excel & CSV Bulk Import**
  - Import product catalogs from `.xlsx`, `.xls`, and `.csv` workbooks using `exceljs`, with support across multiple worksheets, column header detection, row validation preview, and **Skip** or **Update** duplicate handling.
- **Offline PDF Invoice Extraction**
  - Extract line items and quantities from text-based PDF invoices via a locally bundled `pdfjs-dist` worker using coordinate-based line reconstruction.
  - Filters out non-item noise (HSN codes, MRP, tax/rate columns, metadata, and secondary e-Way Bill copies) and detects scanned image-only PDFs with an actionable error message.
- **Deterministic Matching & Alias Memory**
  - Matches invoice descriptions against saved products with unit normalization (`250 mL` → `250ml`, `20 gm` → `20g`), cosmetic spelling/plural canonicalization, and strict size-conflict guards (`30ml` never auto-matches `100ml`).
  - Automatically learns confirmed manual selections into `product_aliases` for instant `Saved Alias` matching on future invoices.
- **Interactive Review & Immutable Calculation Snapshots**
  - Adjust quantities and remap products via a portal-positioned searchable dropdown (`SearchableSelect`) before confirming.
  - Persists calculation breakdowns (`calculation_history` and `calculation_items`) as immutable snapshots per conversation thread, unaffected by later catalog edits or deletions.
- **Desktop Polish & Theme Persistence**
  - Multi-thread conversation history (`conversations` and `messages`) with thread search, rename, and cascade delete.
  - Persistent Light and Dark themes stored in `preferences.json` and synced with Electron `nativeTheme`.
  - Single-instance lock, external URL navigation guard, native menu bar disabled, and one-click **Open Data Folder** access in Settings.

---

## Calculation Model

For every confirmed invoice line item:

```text
required_boxes = Math.ceil(invoice_qty / box_qty)
total_weight   = roundWeight((invoice_qty / box_qty) * box_weight)   // proportional weight, 2 decimal places
```

Grand totals aggregate total pieces, total boxes, and total shipment weight (`kg`) deterministically across all line items in both the renderer and the Electron main-process snapshot service.

---

## Architecture & Tech Stack

| Layer | Technology |
| :--- | :--- |
| **UI Renderer** | React 19, JavaScript (`.jsx`/`.js`), Tailwind CSS v4, Lucide React |
| **Build Tool** | Vite 8 (with Rolldown chunk splitting and local `pdf.worker.min.mjs` bundling) |
| **Desktop Shell** | Electron 45 (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`) |
| **Database Engine** | Built-in `node:sqlite` (`DatabaseSync`) with ordered SQL migrations (`001`–`004`) |
| **Document Engines** | `pdfjs-dist` (local PDF text parsing), `exceljs` (`.xlsx`/`.xls`/`.csv` import) |
| **Packaging & Lint** | `electron-builder` (`nsis`, `portable`, `appx`), `oxlint` |

### Security Boundaries
- `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` are enforced on the application `BrowserWindow`.
- All IPC channels are explicitly exposed via `contextBridge` in [electron/preload.js](./electron/preload.js).
- New window creation (`setWindowOpenHandler`) is denied and renderer navigation (`will-navigate`) is restricted to the local app bundle (or local Vite dev server during development).
- Attached PDFs are validated for `.pdf` extension and `%PDF-` file signature before copying to managed local storage.

---

## Project Structure

```text
weightflow/
├── build/                    # App icons (icon.ico, icon.png) and Microsoft Store appx tiles
├── electron/
│   ├── database/
│   │   ├── db.js             # node:sqlite connection, PRAGMA foreign_keys, transaction & migration runner
│   │   ├── schema.sql        # Canonical schema reference
│   │   └── migrations/       # Sequential SQL migrations (001_init .. 004_calculation_history)
│   ├── services/             # Main-process SQLite, Excel import, invoice storage & snapshot services
│   ├── launch.js             # Dev launcher clearing ELECTRON_RUN_AS_NODE
│   ├── main.js               # Window lifecycle, single-instance lock, security guards, IPC handlers
│   └── preload.js            # Sandboxed window.weightflow API bridge
├── public/                   # Static public assets (icon.png)
├── scripts/
│   └── run-tests.cjs         # Unified runner for Node ESM unit tests & Electron SQLite tests
├── src/
│   ├── components/           # UI primitives, Sidebar, Chat, InvoiceReview/Result, Product dialogs
│   ├── hooks/                # useTheme, useToast
│   ├── pages/                # ChatPage, ProductsPage, SettingsPage
│   ├── services/             # pdfService, invoiceParser, matchingService, calculationService
│   ├── styles/               # Tailwind CSS theme tokens (--wf-*)
│   └── App.jsx               # Root application shell and IPC workflows
├── tests/                    # Calculation, invoice parser, matching, and SQLite persistence tests
├── electron-builder.yml      # Windows NSIS, portable, and Microsoft Store AppX configuration
└── vite.config.js            # Vite + Tailwind v4 configuration
```

---

## Development Setup

### Prerequisites
- **Windows 10 / Windows 11 (x64)**
- **Node.js 22+ / 24+** and **npm**

### Install & Run

```powershell
# Install dependencies
npm install

# Launch Vite dev server + Electron desktop window
npm run electron:dev
```

### Quality Checks & Tests

```powershell
# Lint codebase (oxlint)
npm run lint

# Run unit tests (Node ESM) + SQLite persistence tests (Electron Node)
npm test

# Build production renderer bundle
npm run build
```

---

## Windows & Microsoft Store Packaging

```powershell
# Unpacked Windows directory build -> release/win-unpacked/WeightFlow.exe
npm run build:dir

# Windows NSIS installer & portable executable -> release/
npm run build:win

# Microsoft Store AppX package -> release/WeightFlow 1.0.0.appx
npm run build:appx
```

> **Note:** `npm run build:appx` generates an unsigned store-ready `.appx` (`Windows Store only build`) configured in [electron-builder.yml](./electron-builder.yml). Microsoft Partner Center signs the package upon Store submission.

---

## Local Data Storage

WeightFlow stores all runtime files locally inside the Windows user data directory (`%AppData%\WeightFlow`, or open directly from **Settings → Open Data Folder**):

- `weightflow.db` — SQLite database (`products`, `product_aliases`, `conversations`, `messages`, `calculation_history`, `calculation_items`)
- `attachments/` — Managed copies of attached invoice PDFs
- `preferences.json` — Persisted Light/Dark theme selection

---

## License

Licensed under the [MIT License](./LICENSE).
