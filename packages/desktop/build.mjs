import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const desktopDirectory = path.dirname(fileURLToPath(import.meta.url))
const buildConfigPath = path.join(desktopDirectory, 'build-config.json')
const require = createRequire(import.meta.url)
const electronBuilderCli = require.resolve('electron-builder/cli.js')
const appUrl = process.env.APP_URL?.trim() || null

writeFileSync(buildConfigPath, JSON.stringify({ appUrl }, null, 2))

const result = spawnSync(process.execPath, [electronBuilderCli, ...process.argv.slice(2)], {
  cwd: desktopDirectory,
  stdio: 'inherit',
})

rmSync(buildConfigPath, { force: true })

if (result.error) throw result.error
process.exitCode = result.status ?? 1
