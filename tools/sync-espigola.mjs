import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const site = resolve(process.argv[2] ?? '../website')
const theme = await readFile(resolve(site, 'assets/css/generated/design-theme.css'), 'utf8')
if (!theme.startsWith('@theme {') || !theme.includes('--color-cobalt:')) {
  throw new Error('Expected the generated Espigola Tailwind theme')
}
// Publish the same custom properties to the browser without the Hugo pipeline.
await writeFile('src/espigola.css',
  '/* Generated from Espigola DESIGN.md via npm run sync:espigola */\n' +
  theme.replace('@theme {', ':root {').trimEnd() + '\n')
await mkdir('public/fonts', { recursive: true })
for (const path of ['favicon.svg', 'fonts/LICENSE', 'fonts/jost-latin-wght-normal.woff2', 'fonts/jost-latin-ext-wght-normal.woff2']) {
  await copyFile(resolve(site, 'static', path), resolve('public', path))
}
