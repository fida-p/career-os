// Only the public release settings enter Vite. Keep developer .env files out.
import { build } from 'vite'
import { readFile, writeFile, readdir, lstat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export function publicConfig(env) {
  const origin = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(origin ?? '') ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key ?? '')) {
    throw Error('Pages requires the standard Supabase project origin and publishable key.')
  }
  return { origin, key }
}

export function scopeHeaders(source, origin) {
  const wildcard = 'https://*.supabase.co'
  if (source.split(wildcard).length !== 2 || !source.includes("connect-src 'self' " + wildcard)) {
    throw Error('Review the Pages connection policy before building.')
  }
  return source.replace(wildcard, origin)
}

export async function buildPages(outDir = 'dist') {
  const { origin, key } = publicConfig(process.env)
  const headers = scopeHeaders(await readFile('public/_headers', 'utf8'), origin)
  await build({ envDir: false, build: { outDir, copyPublicDir: false, sourcemap: false } })
  const names = await readdir(outDir, { recursive: true })
  let configured = false
  for (const name of names) {
    const path = resolve(outDir, name)
    const info = await lstat(path)
    if (name === 'assets' && info.isDirectory()) continue
    if (!info.isFile() || !/^(?:index\.html|assets[/\\][\w.-]+\.(?:js|css))$/.test(name)) {
      throw Error('Unexpected release file. Inspect dist before publication.')
    }
    const content = await readFile(path, 'utf8')
    if (/sb_secret_[A-Za-z0-9_-]+|BEGIN [A-Z ]*PRIVATE KEY|postgres(?:ql)?:\/\//i.test(content)) {
      throw Error('Potential private material in output. Do not publish.')
    }
    if (name.endsWith('.js') && content.includes(origin) && content.includes(key)) configured = true
  }
  if (!configured || !names.includes('index.html')) throw Error('Missing Pages configuration or entry point.')
  await writeFile(resolve(outDir, '_headers'), headers)
  console.log('Static Pages build verified. Connections restricted to the configured Supabase origin.')
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) await buildPages()
