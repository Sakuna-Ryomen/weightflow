const { app, BrowserWindow, ipcMain, Menu, nativeTheme, shell } = require('electron')
const fs = require('fs')
const path = require('path')
const { initDatabase, closeDatabase } = require('./database/db')
const productService = require('./services/productService')
const productImportService = require('./services/productImportService')
const conversationService = require('./services/conversationService')
const invoiceService = require('./services/invoiceService')
const calculationHistoryService = require('./services/calculationHistoryService')

let mainWindow = null

function getPreferencesPath() {
  return path.join(app.getPath('userData'), 'preferences.json')
}

function readThemePreference() {
  try {
    const filePath = getPreferencesPath()
    if (!fs.existsSync(filePath)) return 'light'
    const raw = fs.readFileSync(filePath, 'utf8')
    const parsed = JSON.parse(raw)
    return parsed?.theme === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function writeThemePreference(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light'
  const filePath = getPreferencesPath()
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  let existing = {}
  try {
    if (fs.existsSync(filePath)) {
      existing = JSON.parse(fs.readFileSync(filePath, 'utf8')) || {}
    }
  } catch {
    existing = {}
  }
  fs.writeFileSync(
    filePath,
    JSON.stringify({ ...existing, theme: normalized }, null, 2),
    'utf8',
  )
  return normalized
}

function applyNativeTheme(theme) {
  nativeTheme.themeSource = theme
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor(theme === 'dark' ? '#0F1115' : '#FAFAF9')
  }
}

function getAppIconPath() {
  const candidates = [
    path.join(__dirname, '../build/icon.ico'),
    path.join(__dirname, '../build/icon.png'),
    path.join(__dirname, '../dist/icon.png'),
    path.join(__dirname, '../public/icon.png'),
  ]
  return candidates.find((candidate) => fs.existsSync(candidate))
}

function createMainWindow() {
  const initialTheme = readThemePreference()
  nativeTheme.themeSource = initialTheme
  const iconPath = getAppIconPath()

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'WeightFlow',
    ...(iconPath ? { icon: iconPath } : {}),
    backgroundColor: initialTheme === 'dark' ? '#0F1115' : '#FAFAF9',
    autoHideMenuBar: true,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow.setMenuBarVisibility(false)

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
    mainWindow.focus()
  })

  // Prevent arbitrary new windows or external navigation inside the app shell.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  const devServerUrl = process.env.VITE_DEV_SERVER_URL
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const isAllowedDev = devServerUrl && targetUrl.startsWith(devServerUrl)
    const isLocalFile = targetUrl.startsWith('file://')
    if (!isAllowedDev && !isLocalFile) {
      event.preventDefault()
    }
  })

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
    console.error(`[WeightFlow] Failed to load (${errorCode}): ${errorDescription}`)
    if (devServerUrl) {
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.loadURL(devServerUrl)
        }
      }, 500)
    }
  })

  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

function handleIpc(channel, handler) {
  ipcMain.handle(channel, async (_event, ...args) => {
    try {
      const data = await handler(...args)
      return { ok: true, data }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'An unexpected error occurred.',
      }
    }
  })
}

function registerIpcHandlers() {
  ipcMain.handle('app:ping', () => ({
    ok: true,
    timestamp: new Date().toISOString(),
  }))

  ipcMain.handle('app:getInfo', () => ({
    name: 'WeightFlow',
    version: app.getVersion(),
    platform: process.platform,
    userDataPath: app.getPath('userData'),
  }))

  ipcMain.handle('app:openDataFolder', async () => {
    const userDataPath = app.getPath('userData')
    const error = await shell.openPath(userDataPath)
    if (error) {
      throw new Error(error)
    }
    return { ok: true, path: userDataPath }
  })

  ipcMain.handle('settings:getTheme', () => readThemePreference())

  ipcMain.handle('settings:setTheme', (_event, theme) => {
    if (theme !== 'light' && theme !== 'dark') {
      throw new Error('Invalid theme value. Expected "light" or "dark".')
    }
    const saved = writeThemePreference(theme)
    applyNativeTheme(saved)
    return saved
  })

  handleIpc('products:list', () => productService.listProducts())
  handleIpc('products:search', (query) => productService.searchProducts(query))
  handleIpc('products:create', (payload) => productService.createProduct(payload))
  handleIpc('products:update', (idOrPayload, maybeData) => {
    if (idOrPayload && typeof idOrPayload === 'object' && maybeData === undefined) {
      const { id, ...data } = idOrPayload
      return productService.updateProduct(id, data)
    }
    return productService.updateProduct(idOrPayload, maybeData)
  })
  handleIpc('products:delete', (id) => productService.deleteProduct(id))
  handleIpc('products:listAliases', () => productService.listAliases())
  handleIpc('products:saveAliases', (entries) => productService.upsertAliases(entries))
  handleIpc('products:deleteAlias', (id) => productService.deleteAlias(id))
  handleIpc('products:parseSpreadsheet', (payload) =>
    productImportService.parseProductsSpreadsheet(payload),
  )
  handleIpc('products:bulkImport', (payload) => productService.bulkImportProducts(payload))

  handleIpc('conversations:list', () => conversationService.listConversations())
  handleIpc('conversations:search', (query) => conversationService.searchConversations(query))
  handleIpc('conversations:create', (title) => conversationService.createConversation(title))
  handleIpc('conversations:get', (id) => conversationService.getConversation(id))
  handleIpc('conversations:rename', (id, title) => conversationService.renameConversation(id, title))
  handleIpc('conversations:delete', (id) => conversationService.deleteConversation(id))
  handleIpc('conversations:addMessage', (payload) => conversationService.addMessage(payload))

  handleIpc('invoices:saveAttachment', (payload) => invoiceService.saveInvoiceAttachment(payload))

  handleIpc('calculations:saveSnapshot', (payload) =>
    calculationHistoryService.saveCalculationSnapshot(payload),
  )
  handleIpc('calculations:listByConversation', (conversationId) =>
    calculationHistoryService.listCalculationsByConversation(conversationId),
  )
}

const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    initDatabase()
    registerIpcHandlers()
    createMainWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow()
      }
    })
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('will-quit', () => {
  closeDatabase()
})
