import { defineConfig, loadEnv } from 'vite'
import tailwind from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const origin = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_ORIGIN
  if (origin) {
    const url = URL.parse(origin)
    const local = url && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (
      !url ||
      url.origin !== origin ||
      (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))
    )
      throw new Error('VITE_API_ORIGIN must be an exact HTTPS origin or a local HTTP origin')
  }
  return { plugins: [tailwind()], base: '/' }
})
