import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'

/**
 * Local only: runs the Vercel functions in /api inside `npm run dev`,
 * so the app works locally without the Vercel CLI. On Vercel, /api is served by Vercel itself.
 */
function localApi(): Plugin {
  return {
    name: 'local-vercel-api',
    configureServer(server: ViteDevServer) {
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), ''))
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = new URL(req.url || '/', 'http://localhost')
        const m = /^\/api\/([a-z]+)$/.exec(url.pathname)
        if (!m) return next()
        let body = ''
        for await (const chunk of req) body += chunk
        const vreq = Object.assign(req, {
          query: Object.fromEntries(url.searchParams),
          body: body ? JSON.parse(body) : undefined,
        })
        const vres = Object.assign(res, {
          status(code: number) { res.statusCode = code; return vres },
          json(obj: unknown) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); return vres },
        })
        try {
          const mod = await server.ssrLoadModule(`/api/${m[1]}.ts`)
          await mod.default(vreq, vres)
        } catch (e) {
          res.statusCode = 404
          res.end(JSON.stringify({ ok: false, msg: (e as Error).message }))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localApi()],
})
