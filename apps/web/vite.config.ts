import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Fixed port: it must match supabase/config.jsonc (auth.site_url) and the
    // ALLOWED_ORIGINS list used by the Edge Functions' CORS check.
    port: 5173,
    strictPort: true,
  },
})
