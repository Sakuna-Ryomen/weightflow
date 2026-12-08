const { spawn } = require('child_process')
const electronBinary = require('electron')

// Ensure Electron never inherits ELECTRON_RUN_AS_NODE=1 from an IDE host process.
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE

const child = spawn(electronBinary, ['.'], {
  stdio: 'inherit',
  env,
})

child.on('exit', (code) => {
  process.exit(code ?? 0)
})

