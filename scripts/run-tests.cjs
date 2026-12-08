const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const projectRoot = path.resolve(__dirname, '..')

function runStep(label, command, args, env) {
  console.log(`\n=== ${label} ===`)
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    stdio: 'inherit',
    env,
  })

  if (result.error) {
    console.error(`Failed to launch ${label}:`, result.error)
    process.exit(1)
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

const nodeEnv = { ...process.env }
delete nodeEnv.ELECTRON_RUN_AS_NODE

runStep(
  'Unit Tests (Node ESM)',
  process.execPath,
  [
    '--test',
    'tests/calculationService.test.mjs',
    'tests/invoiceParser.test.mjs',
    'tests/matchingService.test.mjs',
  ],
  nodeEnv,
)

const explicitElectronExe = path.join(
  projectRoot,
  'node_modules',
  'electron',
  'dist',
  'electron.exe',
)
const electronBinary = fs.existsSync(explicitElectronExe)
  ? explicitElectronExe
  : require('electron')

const electronEnv = {
  ...process.env,
  ELECTRON_RUN_AS_NODE: '1',
}

runStep(
  'SQLite Persistence Tests (Electron Node 24)',
  electronBinary,
  ['--test', 'tests/sqlitePersistence.test.cjs'],
  electronEnv,
)
