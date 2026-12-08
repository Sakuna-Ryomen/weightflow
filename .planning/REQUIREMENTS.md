# Requirements: WeightFlow

**Defined:** 2026-12-04
**Core Value:** 100% deterministic, offline-capable PDF invoice packaging and shipment weight calculation backed by local SQLite persistence and full conversation/calculation snapshot history.

## v1 Requirements

### Stage 1 — Project Foundation
- [x] **FOUND-01**: React + Vite + Tailwind CSS v4 + Electron window with secure `preload.js` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`)
- [x] **FOUND-02**: Light-themed ChatGPT-inspired collapsible sidebar, Chat empty state (`"How can I help you today?"`), and navigation across Chat, Products, and Settings

### Stage 2 — SQLite & Product Management
- [x] **PROD-01**: SQLite (`node:sqlite` built into Electron 45) initialized in `app.getPath('userData')` with foreign keys enabled and `products` table
- [x] **PROD-02**: Product Master UI (`Product | Weight | Qty | Actions`) supporting Add, Edit, Delete, Search, positive numeric validation, and unique product name enforcement

### Stage 3 — Chat History
- [x] **CHAT-01**: SQLite `conversations` and `messages` tables with transactional updates and foreign keys
- [x] **CHAT-02**: New Chat, Recent Chats (sorted by `updated_at`), Rename, Delete (with confirmation), Search, and automatic title generation persisted across restarts

### Stage 4 — Invoice Processing
- [x] **INV-01**: PDF drag-and-drop & file selection in Chat with attachment preview/remove and managed local storage copy
- [x] **INV-02**: PDF.js (`pdfjs-dist`) text extraction with helpful scanned-PDF message when selectable text is missing
- [x] **INV-03**: Adaptable invoice line-item parser + normalized product matching (`matchingService.js`) + manual resolution & quantity review before calculation

### Stage 5 — Calculation Engine
- [x] **CALC-01**: Independent `src/services/calculationService.js` implementing `Required Boxes = Math.ceil(qty / qtyPerBox)` and `Total Weight = Required Boxes * weightPerBox` with numeric validation and decimal weight support
- [x] **CALC-02**: `calculation_history` and `calculation_items` snapshot persistence and structured result table inside chat bubbles

### Stage 6 — Testing & Polish
- [x] **POLISH-01**: Automated/verified tests for DB persistence, invoice parsing, matching accuracy, calculation edge cases, restart recovery, and Windows installer build

## v2 Requirements (Deferred)
- **OCR-01**: Tesseract.js OCR for scanned PDFs
- **AI-01**: Optional OpenRouter / Gemini invoice extraction & natural-language assistant
- **EXP-01**: Excel (`ExcelJS`) and PDF (`jsPDF`) report exports
- **CLOUD-01**: Optional Appwrite Cloud auth/backup (from `Saanvi Cosmetics.md`)

## Traceability

| Requirement | Stage | Status |
|-------------|-------|--------|
| FOUND-01 | Phase 1 | Complete |
| FOUND-02 | Phase 1 | Complete |
| PROD-01 | Phase 2 | Complete |
| PROD-02 | Phase 2 | Complete |
| CHAT-01 | Phase 3 | Complete |
| CHAT-02 | Phase 3 | Complete |
| INV-01 | Phase 4 | Complete |
| INV-02 | Phase 4 | Complete |
| INV-03 | Phase 4 | Complete |
| CALC-01 | Phase 5 | Complete |
| CALC-02 | Phase 5 | Complete |
| POLISH-01 | Phase 6 | Complete |

**Coverage:**
- v1 requirements: 12 total
- Completed: 12 (Stages 1–6)
- Remaining: 0

---
*Last updated: 2026-12-04 after Stage 1 completion*

