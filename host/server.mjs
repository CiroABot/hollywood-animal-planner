/** The planner in the browser, reading the game on this computer: npm run build && npm start */
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handle } from './api.mjs'

const root = fileURLToPath(new URL('../dist', import.meta.url))
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp' }
const port = Number(process.env.PORT ?? 5173)
http.createServer((req, res) => {
  if (handle(req, res)) return
  const file = path.join(root, path.normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^([/\\.]+)/, '') || 'index.html')
  fs.readFile(file, (e, body) => {
    res.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' })
    res.end(e ? '' : body)
  })
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`))
