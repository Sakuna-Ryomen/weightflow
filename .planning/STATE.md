# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-04)

**Core value:** 100% deterministic, offline-capable PDF invoice packaging and shipment weight calculation backed by local SQLite persistence and full conversation/calculation snapshot history.
**Current focus:** Milestone v1.0 Complete — All 6 Stages Verified

## Current Position

Phase: 6 of 6 (Stage 6 — Testing and Polish)
Plan: 1 of 1 in current phase
Status: All 6 stages complete & verified
Last activity: 2026-12-05 — Polished v1.0.0 for Microsoft Store (`release/WeightFlow 1.0.0.appx` built & verified)

Progress: [██████████] 100%

## Accumulated Context

### Decisions

- Stage 1 built in JavaScript with Vite + React 19 + Tailwind CSS v4 + Electron 45 + persistent Light/Dark theme (`preferences.json`).
- `electron/package.json` uses CommonJS so `electron/main.js` and `electron/preload.js` work cleanly with `sandbox: true`.
- `electron/launch.js` strips `ELECTRON_RUN_AS_NODE` so Electron always launches as a desktop app from IDE terminals.
- Stage 2 uses Electron 45's built-in `node:sqlite` (`DatabaseSync`) instead of `better-sqlite3`.
- Stage 3 uses transactional `addMessage` (`runTransaction`) and `ON DELETE CASCADE` on `messages.conversation_id`.
- Stage 4 bundles `pdfjs-dist/build/pdf.worker.min.mjs` locally via Vite `?url`, stores attachments in `userData/attachments`, includes `product_aliases` (`003_product_aliases.sql`), multi-sheet `exceljs` product import, and `SearchableSelect` product picker.
- Stage 5 enforces deterministic `calculationService.js` math (`Math.ceil(qty / boxQty)` * `boxWeight` rounded to 4 decimals) + backend recalculation and immutable `calculation_history` / `calculation_items` snapshots (`004_calculation_history.sql`).
- Stage 6 adds `tests/` + `scripts/run-tests.cjs` (`25/25` passing), `ErrorBoundary.jsx`, Rolldown `codeSplitting` in `vite.config.js`, and Windows NSIS/portable `electron-builder.yml` (`npmRebuild: false`).

### Pending Todos

None — v1.0 scope complete.

### Blockers/Concerns

None.

## Session Continuity

Last session: 2026-12-05 00:54
Stopped at: Stage 6 completed and verified (all 6 stages 100% complete)
Resume file: None
