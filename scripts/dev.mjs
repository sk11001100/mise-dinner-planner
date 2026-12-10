// Starts everything for development with one command: `npm run dev`.
// Shared package (rebuilt on change), API on http://localhost:3101, web app on http://localhost:3100.
import { spawn } from 'node:child_process'

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const tasks = [
  ['shared', ['run', 'dev', '-w', '@mise/shared']],
  ['api', ['run', 'dev', '-w', '@mise/api']],
  ['web', ['run', 'dev', '-w', '@mise/web']],
]

const children = tasks.map(([name, args]) => {
  const child = spawn(npm, args, { stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' })
  const prefix = `[${name}]`.padEnd(9)
  const write = (stream) => (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) if (line.trim()) stream.write(`${prefix}${line}\n`)
  }
  child.stdout.on('data', write(process.stdout))
  child.stderr.on('data', write(process.stderr))
  return child
})

const stop = () => {
  for (const child of children) child.kill()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
