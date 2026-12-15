import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Vite embeds public variables before the browser can reject unsafe values.
// Allow a fully unconfigured (locked) workspace for credential-free CI.
export default defineConfig({
  plugins: [react(), {
    name: 'careeros-public-config',
    configResolved({ env }) {
      const url = env.VITE_SUPABASE_URL
      const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
      if (!url && !key) return
      if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?\/?$/i.test(url ?? '') ||
          !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key ?? '')) {
        throw new Error('Expected an HTTPS Supabase origin and a publishable key. Check public build configuration.')
      }
    },
  }],
})
