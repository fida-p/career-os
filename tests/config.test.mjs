import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveConfig } from 'vite'

test('Vite rejects unsafe public configuration before compiling client code', async () => {
  const origin = 'https://synthetic-local-test.supabase.co'
  const key = 'sb_publishable_disposable'
  const urlVar = 'VITE_SUPABASE_URL'
  const keyVar = 'VITE_SUPABASE_PUBLISHABLE_KEY'
  const previous = [process.env[urlVar], process.env[keyVar]]
  const configure = (url, value) => {
    process.env[urlVar] = url
    process.env[keyVar] = value
    return resolveConfig({ envDir: false, logLevel: 'silent' }, 'build')
  }
  try {
    await configure('', '')
    await configure(origin, key)
    for (const [url, value] of [[origin, 'invalid-private-marker'], [origin, ''], ['', key],
      ['https://synthetic:marker@example.invalid', key], [origin + '?token=marker', key]]) {
      await assert.rejects(configure(url, value), error =>
        error.message.includes('publishable key') && !error.message.includes('marker'))
    }
  } finally {
    for (const [index, name] of [urlVar, keyVar].entries()) {
      if (previous[index] === undefined) delete process.env[name]
      else process.env[name] = previous[index]
    }
  }
})
