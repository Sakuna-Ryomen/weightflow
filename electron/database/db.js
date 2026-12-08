const fs = require('fs')
const path = require('path')
const { DatabaseSync } = require('node:sqlite')

let dbInstance = null
let currentDbPath = null
let transactionDepth = 0

function resolveDefaultDbPath() {
  const electron = require('electron')
  if (!electron || !electron.app || typeof electron.app.getPath !== 'function') {
    throw new Error('Electron app is unavailable; provide an explicit dbPath to initDatabase().')
  }
  return path.join(electron.app.getPath('userData'), 'weightflow.db')
}

function normalizeInitOptions(optionsOrPath) {
  if (typeof optionsOrPath === 'string') {
    return { dbPath: optionsOrPath }
  }
  return optionsOrPath && typeof optionsOrPath === 'object' ? optionsOrPath : {}
}

function ensureMigrationsTable(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)
}

function runMigrations(db, migrationsDir) {
  ensureMigrationsTable(db)

  if (!fs.existsSync(migrationsDir)) {
    return
  }

  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b))

  const selectApplied = db.prepare('SELECT 1 FROM schema_migrations WHERE name = ?')
  const recordMigration = db.prepare('INSERT INTO schema_migrations (name) VALUES (?)')

  for (const fileName of migrationFiles) {
    const alreadyApplied = selectApplied.get(fileName)
    if (alreadyApplied) {
      continue
    }

    const sql = fs.readFileSync(path.join(migrationsDir, fileName), 'utf8')
    db.exec('BEGIN IMMEDIATE;')
    try {
      db.exec(sql)
      recordMigration.run(fileName)
      db.exec('COMMIT;')
    } catch (error) {
      try {
        db.exec('ROLLBACK;')
      } catch {
        // Ignore rollback errors if the transaction was already closed.
      }
      throw error
    }
  }
}

/**
 * Initialize the SQLite database connection, apply pragmas, and run pending migrations.
 * Accepts an optional file path string or options object `{ dbPath, migrationsDir }` for testing.
 */
function initDatabase(optionsOrPath) {
  const options = normalizeInitOptions(optionsOrPath)
  const resolvedPath = options.dbPath || resolveDefaultDbPath()
  const migrationsDir = options.migrationsDir || path.join(__dirname, 'migrations')

  if (dbInstance) {
    if (currentDbPath === resolvedPath) {
      return dbInstance
    }
    closeDatabase()
  }

  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true })
  }

  const db = new DatabaseSync(resolvedPath)
  try {
    db.exec('PRAGMA foreign_keys = ON;')
    db.exec('PRAGMA journal_mode = WAL;')
    db.exec('PRAGMA busy_timeout = 5000;')
    runMigrations(db, migrationsDir)
  } catch (error) {
    try {
      db.close()
    } catch {
      // Ignore close error on failed initialization.
    }
    throw error
  }

  dbInstance = db
  currentDbPath = resolvedPath
  transactionDepth = 0
  return dbInstance
}

/**
 * Return the active DatabaseSync instance.
 */
function getDatabase() {
  if (!dbInstance) {
    throw new Error('Database is not initialized. Call initDatabase() first.')
  }
  return dbInstance
}

/**
 * Close the active SQLite database connection cleanly.
 */
function closeDatabase() {
  if (!dbInstance) {
    return
  }
  try {
    dbInstance.close()
  } finally {
    dbInstance = null
    currentDbPath = null
    transactionDepth = 0
  }
}

/**
 * Execute a synchronous callback inside a SQLite transaction (supporting nested savepoints).
 */
function runTransaction(fn) {
  if (typeof fn !== 'function') {
    throw new TypeError('runTransaction requires a callback function.')
  }

  const db = getDatabase()
  const isOuter = transactionDepth === 0
  const savepointName = `sp_${transactionDepth}`

  if (isOuter) {
    db.exec('BEGIN IMMEDIATE;')
  } else {
    db.exec(`SAVEPOINT ${savepointName};`)
  }
  transactionDepth += 1

  try {
    const result = fn(db)
    if (isOuter) {
      db.exec('COMMIT;')
    } else {
      db.exec(`RELEASE SAVEPOINT ${savepointName};`)
    }
    return result
  } catch (error) {
    try {
      if (isOuter) {
        db.exec('ROLLBACK;')
      } else {
        db.exec(`ROLLBACK TO SAVEPOINT ${savepointName};`)
        db.exec(`RELEASE SAVEPOINT ${savepointName};`)
      }
    } catch {
      // Ignore rollback failure if connection state already aborted the transaction.
    }
    throw error
  } finally {
    transactionDepth = Math.max(0, transactionDepth - 1)
  }
}

module.exports = {
  initDatabase,
  getDatabase,
  closeDatabase,
  runTransaction,
}
