# Phase 5 Summary: Deterministic Calculation Engine & Snapshot History

**Completed:** 2026-12-05
**Requirements:** CALC-01, CALC-02

## What Was Built
- **Calculation Service (`src/services/calculationService.js`)**:
  - Pure JS `calculateProductLine`, `calculateInvoiceTotals`, and `roundWeight` implementing `Required Boxes = Math.ceil(qty / boxQty)` and `Total Weight = Required Boxes * boxWeight` with 4-decimal rounding safety and strict positive integer/weight validation.
- **SQLite Snapshot Persistence**:
  - `electron/database/migrations/004_calculation_history.sql` & `electron/database/schema.sql`: Added `calculation_history` and `calculation_items` (`ON DELETE SET NULL` on `product_id` so snapshots stay immutable if products are later edited or deleted; `ON DELETE CASCADE` on `conversation_id`).
  - `electron/services/calculationHistoryService.js`, `electron/services/conversationService.js`, `electron/main.js`, `electron/preload.js`: Transactional `saveCalculationSnapshot`, backend recalculation guard, `listCalculationsByConversation`, and automatic `message.calculation` attachment inside `getConversation`.
- **Chat Result Table UI**:
  - `src/components/invoice/CalculationResultCard.jsx`, `src/components/chat/ChatMessageBubble.jsx`, `src/components/invoice/InvoiceReviewCard.jsx`, `src/App.jsx`: Added 3 summary KPI tiles + 6-column product breakdown + Grand Total row inside current and reopened conversation bubbles.

## Verification
- `calculationService.js` unit tests passed (prompt examples, decimal weights, fractional box ceiling, validation errors).
- Isolated Electron `node:sqlite` snapshot tests passed (migration, `getConversation` snapshot hydration, immutability across product edits/deletes, cascade delete).
- `npm run lint` (`oxlint`): 0 warnings, 0 errors across 39 files.
- `npm run build` (`vite build`): succeeded in 2.91s.

