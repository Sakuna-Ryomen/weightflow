# WeightFlow

Offline Windows desktop application built with **React**, **Vite**, **Tailwind CSS**, **JavaScript**, and **Electron** for local product packaging management, PDF invoice processing, and deterministic box & shipment weight calculation.

## Architecture & Stack

- **Frontend**: React 19, Vite, JavaScript (`.jsx`/`.js`), Tailwind CSS v4, Lucide React
- **Desktop Shell**: Electron (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`) with typed `preload.js` bridge
- **Local Database (Stage 2+)**: SQLite (`better-sqlite3`) stored in Electron `userData`
- **PDF Processing (Stage 4+)**: `pdfjs-dist` with deterministic parsing and normalized product matching
- **Calculations (Stage 5+)**: Pure JavaScript `calculationService.js` (no external AI or cloud required)

## Stage Progress

- [x] **Stage 1 — Project Foundation** (Completed)
- [x] **Stage 2 — SQLite and Product Management** (Completed)
- [x] **Stage 3 — Chat History** (Completed)
- [x] **Stage 4 — Invoice Processing** (Completed)
- [x] **Stage 5 — Calculation Engine** (Completed)
- [x] **Stage 6 — Testing and Polish** (Completed)

## Setup & Commands

```powershell
# Install dependencies
npm install

# Run desktop app in development (Vite + Electron in a single command)
npm run electron:dev

# Lint, test, and build production renderer bundle
npm run lint
npm test
npm run build

# Build Windows unpacked executable or NSIS/portable installer
npm run build:dir
npm run build:win
```

## Planning & Skill Files

- Original Idea & Business Notes: [Saanvi Cosmetics.md](./Saanvi%20Cosmetics.md)
- GSD Spec & Roadmap: [.planning/PROJECT.md](./.planning/PROJECT.md), [.planning/REQUIREMENTS.md](./.planning/REQUIREMENTS.md), [.planning/ROADMAP.md](./.planning/ROADMAP.md), [.planning/STATE.md](./.planning/STATE.md)
- Ralph Loop Queue & Journal: [PRD.md](./PRD.md), [progress.txt](./progress.txt)
