// Development: compile with TypeScript in watch mode and restart the server whenever the
// compiled output changes. No extra tools needed.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const tsc = require.resolve('typescript/bin/tsc')
const cwd = fileURLToPath(new URL('..', import.meta.url))
let server = null

const compiler = spawn(process.execPath, [tsc, '-p', 'tsconfig.json', '--watch', '--preserveWatchOutput'], { cwd, stdio: ['ignore', 'pipe', 'inherit'] })

compiler.stdout.on('data', (chunk) => {
  const text = chunk.toString()
  process.stdout.write(text)
  if (!server && /Found 0 errors/.test(text)) {
    server = spawn(process.execPath, ['--watch-path=dist', '--disable-warning=ExperimentalWarning', 'dist/main.js'], { cwd, stdio: 'inherit' })
  }
})

const stop = () => {
  compiler.kill()
  server?.kill()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
