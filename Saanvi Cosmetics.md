# Saanvi Cosmetics — Windows Desktop Application Plan

> **Architecture Review & Project Brief** (Prepared using **Roo Architect**, **GSD**, and **Ralph Loop** workflows)

## 1. Project Vision (From Your Notes)

**Saanvi Cosmetics** is a Windows desktop application (distributed via the **Microsoft Store**) built with **React + Electron** to manage cosmetics product data, process supplier/sales invoices using AI, calculate accurate totals/weights/box quantities, and sync/restore data to the cloud via **Appwrite**.

### Core Feature Pillars
1. **One-Time Email Login & Cloud Backup/Restore** (Appwrite Cloud)
2. **Product Data Management** (`Name`, `Weight`, `Qty Per Box`)
3. **AI Invoice Chatbot** (ChatGPT-style previous chats sidebar, drag-and-drop or browse invoice upload, structured extraction + calculations)
4. **Summary Dashboard** (Totals, processed invoices, box/weight analytics)
5. **Profile & Settings** (Appwrite account/sync status, AI provider & preferences)
6. **Microsoft Store Distribution** (Windows `.appx` / MSIX package)

---

## 2. Roo Architect Evaluation: What I Think & Best Options

Your overall concept is very practical for a small cosmetics business or distributor: combining **offline-first local speed** with **one-time cloud login/restore** and **AI invoice parsing** solves real daily manual entry work. However, two or three architectural choices in your draft will determine whether Microsoft Store review, accuracy, and maintenance are smooth or painful.

### Option Comparison Matrix

| Layer | Your Draft Options | Recommended Best Option | Why This Option Wins |
| :--- | :--- | :--- | :--- |
| **Frontend Shell** | React + Electron | **Electron + Vite + React + TypeScript + Tailwind CSS** (`electron-vite` or Vite + `electron-builder`) | Fast builds, strict `contextIsolation: true` + typed `preload` bridge, clean UI components, and mature Windows `.appx` packaging. |
| **Backend Layer** | Express + Node | **Electron Main Process + Typed IPC** *(No separate Express server)* | An open localhost Express port triggers Windows Firewall prompts, port-conflict bugs, and stricter Microsoft Store scrutiny. Put business logic directly in modular Node/TS services inside Electron Main. *(Use Express only if you later expose a web/mobile client.)* |
| **Local Database** | MongoDB or SQLite ("just for file") | **SQLite (`better-sqlite3` + Drizzle ORM)** | MongoDB requires installing and running a background `mongod` service, which fails Microsoft Store sandboxing and hurts non-technical users. SQLite is a single `.db` file in `app.getPath('userData')`, instant, ACID-safe, and easy to export/backup. |
| **Cloud Auth & Sync** | Appwrite Cloud (Email login, restore & store, one-time login) | **Appwrite Cloud + Electron `safeStorage` + Local-First Sync** | Persist the Appwrite session securely with Windows DPAPI (`safeStorage`) for true one-time login. Work locally on SQLite first, then push/restore snapshots & invoice files to Appwrite Databases + Storage. |
| **AI Invoice & Math** | OpenRouter / Gemini ("Extracts required data from Invoice, calculates and give sum") | **Gemini Flash (`@google/genai`) primary + OpenRouter optional, with Deterministic TS Math** | **Critical:** Never let an LLM perform final arithmetic. Use Gemini's structured JSON schema (`responseSchema`) to extract line items from PDF/image invoices, match them against SQLite Product Data, and compute sums, box counts, and weights in **TypeScript** for 100% accuracy. |
| **API Key Security** | Embedded key vs user key vs proxy | **Appwrite Function Proxy (Best for Store)** or **BYOK in Settings (`safeStorage`)** | Never ship a raw Gemini/OpenRouter API key inside an Electron bundle (it can be extracted from `.asar`). Either proxy AI calls via an Appwrite Function tied to the logged-in user, or let the user paste their own key encrypted in Settings. |
| **Store Packaging** | Upload on Microsoft Store | **`electron-builder` (`appx` / MSIX)** | Store all mutable files (`saanvi.db`, cached invoices, logs) in `app.getPath('userData')` because the MSIX install folder is read-only. Test locally with a self-signed cert; Microsoft Partner Center re-signs on Store upload. |

---

## 3. Recommended System Architecture

```mermaid
flowchart LR
  UI["React UI (Dashboard, Chatbot, Products, Profile, Settings)"]
  Preload["Preload Bridge (contextBridge)"]
  Main["Electron Main Services"]
  SQLite[("Local SQLite DB in userData")]
  Calc["Deterministic Calculator Engine"]
  AI["AI Extractor (Gemini / OpenRouter via Appwrite Function or Key)"]
  Appwrite[("Appwrite Cloud (Auth, Databases, Storage)")]

  UI <--> Preload
  Preload <--> Main
  Main <--> SQLite
  Main <--> Calc
  Main <--> AI
  Main <--> Appwrite
```

### How the Invoice Chatbot Flow Works Accurately
1. User drags & drops or browses an invoice file (PDF, PNG/JPG, or CSV) in the **AI Chatbot** view.
2. Electron Main reads the file and sends it to the **AI Extractor** (with your `Product Data` catalog names as context hints) to return strict JSON line items (`itemName`, `qty`, `unit`, `weight`, `price`).
3. The **Deterministic Calculator Engine** matches each extracted item to your local SQLite **Product Data** (`Name`, `Weight`, `Qty Per Box`), flags low-confidence matches for quick confirmation, and calculates exact:
   - Total boxes & loose units
   - Total weight (g / kg)
   - Line subtotals & grand sum
4. Both the conversation and calculated invoice record are saved to SQLite (`chat_sessions`, `chat_messages`, `invoices`) and synced to **Appwrite Cloud** so switching PCs restores everything seamlessly.

---

## 4. Recommended Application Screens (Sidebar Navigation)

1. **Login Screen** — Clean one-time Appwrite email login (Email/Password or Email OTP) with automatic cloud data restore on fresh devices.
2. **Summary Dashboard** — Total invoices processed, grand totals, total weight & boxes, recent activity, and sync badge.
3. **AI Chatbot** — ChatGPT-style collapsible sidebar of previous chats, drag-and-drop/browse invoice dropzone, structured extraction preview table, and verified sum breakdown.
4. **Product Data** — Searchable CRUD table (`Name`, `Weight`, `Qty Per Box`) with CSV/Excel import & export.
5. **Profile** — Logged-in Appwrite user details, last cloud backup timestamp, manual **Backup Now / Restore from Cloud** buttons, and sign-out.
6. **Settings** — AI provider selector (`Gemini` / `OpenRouter`), API key / Appwrite proxy toggle, default weight unit (`g` / `kg`), currency (`INR` / `USD`), and theme.

---

## 5. Companion Planning Artifacts in This Workspace

- **GSD Project Spec & Roadmap**: [PROJECT.md](file:///d:/VSCode/React%20Electron/saanvi-cosmetics/.planning/PROJECT.md), [REQUIREMENTS.md](file:///d:/VSCode/React%20Electron/saanvi-cosmetics/.planning/REQUIREMENTS.md), [ROADMAP.md](file:///d:/VSCode/React%20Electron/saanvi-cosmetics/.planning/ROADMAP.md), [STATE.md](file:///d:/VSCode/React%20Electron/saanvi-cosmetics/.planning/STATE.md)
- **Ralph Loop Task Queue**: [PRD.md](file:///d:/VSCode/React%20Electron/saanvi-cosmetics/PRD.md) and [progress.txt](file:///d:/VSCode/React%20Electron/saanvi-cosmetics/progress.txt)

