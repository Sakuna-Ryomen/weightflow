# Roadmap: WeightFlow

## Overview

Build WeightFlow stage by stage as an offline Windows desktop application using React, Vite, Tailwind CSS, JavaScript, Electron, `better-sqlite3`, and `pdfjs-dist`.

## Phases

- [x] **Phase 1: Stage 1 — Project Foundation** - React + Vite + Tailwind + Electron shell, secure preload IPC, sidebar, and workspace navigation
- [x] **Phase 2: Stage 2 — SQLite and Product Management** - `node:sqlite` database setup, `products` schema, and full Product Master CRUD + persistence
- [x] **Phase 3: Stage 3 — Chat History** - `conversations` and `messages` tables with persistent New, Recent, Rename, Delete, and Search
- [x] **Phase 4: Stage 4 — Invoice Processing** - PDF upload, `pdfjs-dist` text extraction, adaptable parser, normalized matching, and pre-calculation review
- [x] **Phase 5: Stage 5 — Calculation Engine** - Pure `calculationService.js`, structured result cards/tables, and `calculation_history` / `calculation_items` snapshots
- [x] **Phase 6: Stage 6 — Testing and Polish** - Persistence, parsing, matching, calculation edge-case tests, restart verification, and Windows installer

## Phase Details

### Phase 1: Stage 1 — Project Foundation
**Goal**: Working React + Vite + Tailwind + Electron desktop shell with secure preload IPC and ChatGPT-inspired layout.
**Depends on**: Nothing (first phase)
**Requirements**: [FOUND-01, FOUND-02]
**Success Criteria** (what must be TRUE):
  1. App launches in Electron (`npm run dev`) with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
  2. Collapsible sidebar, Chat empty state, Products shell, and Settings runtime view work cleanly.
  3. `npm run lint` passes with 0 warnings/errors and `npm run build` succeeds.
**Plans**: 1 plan (Completed)

### Phase 2: Stage 2 — SQLite and Product Management
**Goal**: Persistent SQLite database in `app.getPath('userData')` and full Product Master CRUD (`Product | Weight | Qty | Actions`).
**Depends on**: Phase 1
**Requirements**: [PROD-01, PROD-02]
**Success Criteria** (what must be TRUE):
  1. Built-in `node:sqlite` initializes `weightflow.db` in `userData` with `PRAGMA foreign_keys = ON`.
  2. Users can add, edit, delete, and search products with unique name and positive numeric validation.
  3. Saved products persist across full app restarts.
**Plans**: 1 plan (Completed)

### Phase 3: Stage 3 — Chat History
**Goal**: Persistent SQLite-backed conversation history with New, Recent, Rename, Delete, and Search.
**Depends on**: Phase 2
**Requirements**: [CHAT-01, CHAT-02]
**Success Criteria** (what must be TRUE):
  1. `conversations` and `messages` persist in SQLite across restarts.
  2. Sidebar lists conversations sorted by `updated_at` with functional search and 3-dot Rename/Delete.
**Plans**: 1 plan (Completed)

### Phase 4: Stage 4 — Invoice Processing
**Goal**: PDF upload, `pdfjs-dist` extraction, adaptable line-item parsing, normalized product matching, and manual review.
**Depends on**: Phase 3
**Requirements**: [INV-01, INV-02, INV-03]
**Success Criteria** (what must be TRUE):
  1. Digital PDFs extract text reliably; scanned PDFs display a clear message explaining OCR is not yet available.
  2. Products match against SQLite with normalized matching; unmatched/ambiguous items require manual selection before calculation.
**Plans**: 1 plan (Completed)

### Phase 5: Stage 5 — Calculation Engine
**Goal**: Deterministic `src/services/calculationService.js` calculations, chat result tables, and immutable snapshot history.
**Depends on**: Phase 4
**Requirements**: [CALC-01, CALC-02]
**Success Criteria** (what must be TRUE):
  1. `Required Boxes = Math.ceil(Invoice Quantity / Quantity Per Box)` and `Total Weight = Required Boxes * Weight Per Box` pass all edge-case checks.
  2. Calculation snapshots save to `calculation_history` and `calculation_items` and remain unchanged if products are later edited.
**Plans**: 1 plan (Completed)

### Phase 6: Stage 6 — Testing and Polish
**Goal**: Comprehensive test coverage, UX polish across all states, and Windows installer build.
**Depends on**: Phase 5
**Requirements**: [POLISH-01]
**Success Criteria** (what must be TRUE):
  1. All persistence, parsing, matching, and calculation tests pass.
  2. Windows installer builds cleanly and runs verified end-to-end.
**Plans**: 1 plan (Completed)

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Stage 1 — Project Foundation | 1/1 | Complete | 2026-12-04 |
| 2. Stage 2 — SQLite and Product Management | 1/1 | Complete | 2026-12-04 |
| 3. Stage 3 — Chat History | 1/1 | Complete | 2026-12-04 |
| 4. Stage 4 — Invoice Processing | 1/1 | Complete | 2026-12-04 |
| 5. Stage 5 — Calculation Engine | 1/1 | Complete | 2026-12-05 |
| 6. Stage 6 — Testing and Polish | 1/1 | Complete | 2026-12-05 |

