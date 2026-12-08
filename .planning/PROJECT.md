# WeightFlow (Saanvi Cosmetics Desktop App)

## What This Is

WeightFlow is a lightweight, offline-first Windows desktop application built with React, Vite, Tailwind CSS, JavaScript, and Electron. It stores product packaging specifications (`product_name`, `weight` per box in kg, `qty` per box in pcs) locally in SQLite (`better-sqlite3`), extracts product names and quantities from uploaded PDF invoices via PDF.js, matches them against saved products, and deterministically calculates required boxes and total shipment weight inside a ChatGPT-inspired conversation interface.

## Core Value

100% deterministic, offline-capable PDF invoice packaging and shipment weight calculation backed by local SQLite persistence and full conversation/calculation snapshot history.

## Requirements

### Validated

<!-- Shipped and confirmed valuable. -->

- ✓ **FOUND-01**: React + Vite + Tailwind CSS + Electron desktop shell with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, collapsible ChatGPT-style sidebar, and Chat/Products/Settings navigation — Stage 1

### Active

<!-- Current scope. Building toward these. -->

- [ ] **PROD-01**: Local SQLite (`better-sqlite3`) database in `app.getPath('userData')` with `products` CRUD, validation, duplicate prevention, and search
- [ ] **CHAT-01**: Persistent `conversations`, `messages`, `calculation_history`, and `calculation_items` tables with New/Recent/Rename/Delete/Search chats
- [ ] **INV-01**: PDF drag-and-drop/browse upload with `pdfjs-dist` text extraction and adaptable invoice line-item parsing
- [ ] **MATCH-01**: Normalized string matching against SQLite products with manual resolution for unmatched/ambiguous items and quantity review
- [ ] **CALC-01**: Pure `src/services/calculationService.js` computing `Math.ceil(qty / qtyPerBox)` and `boxes * weightPerBox`, plus grand totals and snapshots
- [ ] **POLISH-01**: End-to-end testing (persistence, parsing, matching, edge cases, restarts) and Windows packaging polish

### Out of Scope

<!-- Explicit boundaries. Includes reasoning to prevent re-adding. -->

- **AI APIs (OpenAI, Gemini, OpenRouter)** — Explicitly deferred past v1; initial version must run deterministically offline without AI.
- **Express.js / MongoDB / Cloud databases** — Unnecessary external dependencies for a single-user offline desktop app.
- **OCR (Tesseract.js) & ExcelJS/jsPDF exports** — Deferred to future versions; show helpful message for scanned PDFs.
- **TypeScript** — Master prompt specifies consistent JavaScript across Electron and React.

## Context

- Original business notes & future cloud/AI expansion ideas preserved in [Saanvi Cosmetics.md](file:///d:/VSCode/React%20Electron/weightflow/Saanvi%20Cosmetics.md).
- Workspace root: `d:\VSCode\React Electron\weightflow`.
- Stage 1 completed and verified (`oxlint` 0 warnings/errors, `vite build` clean, `npm run dev` launching Electron desktop window).

## Constraints

- **Language**: JavaScript (`.js`, `.jsx`) consistently across `electron/` and `src/`.
- **Offline First**: Zero internet or external API dependency for normal workflows.
- **Security**: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, restricted `preload.js` APIs only.
- **Data Integrity**: `calculationService.js` is the single source of truth; store calculation snapshots so past results never mutate when products are edited.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| JavaScript + Vite + Tailwind v4 + Electron | Matches Master Prompt stack and keeps desktop bundle fast and lightweight | ✓ Good |
| `electron/package.json` (`{"type": "commonjs"}`) | Keeps `electron/main.js` & `electron/preload.js` CommonJS-compatible with `sandbox: true` while `src/` uses ESM | ✓ Good |
| `electron/launch.js` unsetting `ELECTRON_RUN_AS_NODE` | Prevents IDE host env inheritance from breaking `require('electron')` on Windows | ✓ Good |
| Built-in `node:sqlite` (`DatabaseSync`) over `better-sqlite3` | `better-sqlite3` lacks an Electron 45 prebuild and requires VS C++ Build Tools; `node:sqlite` is built into Electron 45 (Node 24.23) with synchronous SQLite API and zero native compilation | ✓ Good |

---
*Last updated: 2026-12-04 after Stage 1 completion*

