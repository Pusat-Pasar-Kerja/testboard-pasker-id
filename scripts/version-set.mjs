#!/usr/bin/env node
/**
 * Sets the release number everywhere it is kept: the four package.json files and their
 * entries in package-lock.json. The API health check and the footer read it from there.
 *
 *   npm run version:set -- 1.10.0
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const WORKSPACES = ['', 'packages/shared', 'apps/api', 'apps/web']

const version = process.argv[2]
if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) {
  console.error('Usage: npm run version:set -- X.Y.Z   (for example 1.10.0)')
  process.exit(1)
}

const readJson = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'))
const writeJson = (file, data) =>
  writeFileSync(join(root, file), `${JSON.stringify(data, null, 2)}\n`)

for (const workspace of WORKSPACES) {
  const file = join(workspace, 'package.json')
  const data = readJson(file)
  console.log(`${file}: ${data.version} -> ${version}`)
  data.version = version
  writeJson(file, data)
}

const lock = readJson('package-lock.json')
lock.version = version
for (const workspace of WORKSPACES) {
  const entry = lock.packages?.[workspace]
  if (!entry) throw new Error(`package-lock.json has no entry for "${workspace || 'the root'}"`)
  entry.version = version
}
writeJson('package-lock.json', lock)
console.log(`package-lock.json: ${WORKSPACES.length} entries -> ${version}`)
