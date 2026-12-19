import { Agent, type IncomingMessage, type ServerResponse } from 'node:http'
import type { Socket } from 'node:net'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type ProxyOptions } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Windows sign-in (NTLM) belongs to one connection, so each browser
 * connection gets its own connection to the API, kept open and closed
 * with it. A shared pool would mix up sign-in steps and accounts.
 */
const oneConnectionEach: ProxyOptions['configure'] = (proxy) => {
  const agents = new WeakMap<Socket, Agent>()
  const web = proxy.web.bind(proxy) as (...args: unknown[]) => void
  const own = (req: IncomingMessage, res: ServerResponse, options = {}) => {
    let agent = agents.get(req.socket)
    if (!agent) {
      const fresh = new Agent({ keepAlive: true, maxSockets: 1 })
      req.socket.once('close', () => fresh.destroy())
      agents.set(req.socket, (agent = fresh))
    }
    web(req, res, { ...options, agent })
  }
  Object.assign(proxy, { web: own })
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // NOMAD_API points the dev server at another API, e.g. a test one on a spare port.
  server: {
    proxy: {
      '/api': {
        target: process.env.NOMAD_API ?? 'http://localhost:5240',
        configure: oneConnectionEach,
        // Sends X-Forwarded-For with the browser's address, so the local developer
        // sign-in refuses another computer reaching the API through this server.
        xfwd: true,
      },
    },
  },
})
