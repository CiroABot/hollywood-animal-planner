/** Reads the game, the installed mods and the saves for the planner. Read only. */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ask } from './titles.mjs'

const home = os.homedir()
const mac = process.platform === 'darwin'
const steam = mac
  ? [path.join(home, 'Library/Application Support/Steam')]
  : process.platform === 'win32'
    ? ['C:/Program Files (x86)/Steam', 'C:/Program Files/Steam']
    : [path.join(home, '.steam/steam'), path.join(home, '.local/share/Steam')]
const userData = process.env.HA_USERDATA ?? (mac ? path.join(home, 'Library/Application Support/com.Weappy.Hollywood-Animal') : path.join(home, 'AppData/LocalLow/Weappy/Hollywood Animal'))
const read = f => { try { return fs.readFileSync(f, 'utf8') } catch { return null } }
const list = d => { try { return fs.readdirSync(d) } catch { return [] } }
const time = f => { try { return fs.statSync(f).mtimeMs } catch { return 0 } }

function findGame() {
  if (process.env.HA_GAME) return process.env.HA_GAME
  for (const root of steam) {
    const libraries = [root, ...(read(path.join(root, 'steamapps/libraryfolders.vdf')) ?? '').matchAll(/"path"\s+"([^"]+)"/g)].map(m => (Array.isArray(m) ? m[1].replaceAll('\\\\', '/') : m))
    for (const l of libraries) {
      const dir = path.join(l, 'steamapps/common/Hollywood Animal')
      if (fs.existsSync(dir)) return dir
    }
  }
  return null
}
const dataDir = game => [path.join(game, 'Hollywood Animal.app/Contents/Resources/Data'), path.join(game, 'Hollywood Animal_Data')].find(d => fs.existsSync(d)) ?? null

function saves() {
  const root = path.join(userData, 'Saves/Profiles')
  return list(root)
    .flatMap(p => list(path.join(root, p)).filter(f => f.endsWith('.json')).map(f => ({ id: `${p}/${f}`, name: f.slice(0, -5), time: time(path.join(root, p, f)) })))
    .sort((a, b) => b.time - a.time)
}

export function answer(url) {
  const game = findGame()
  const data = game && dataDir(game)
  const [, , kind, ...rest] = url.split('?')[0].split('/').map(decodeURIComponent)
  const name = rest.join('/')
  if (/(^|\/)\.\.(\/|$)/.test(name)) return null
  const assets = data && path.join(data, 'StreamingAssets/Data')
  switch (kind) {
    case 'status': {
      const settings = JSON.parse(read(path.join(userData, 'Data/Settings/Player.json')) ?? '{}')
      const mods = game ? ['elements', 'names'].filter(m => fs.existsSync(path.join(game, 'Mods', m + '.json'))) : []
      return JSON.stringify({
        game: !!data, mods, language: settings.LanguageID?.val ?? 'ENG', saves: saves(),
        stamp: data ? [path.join(assets, 'Configs/TagData.json'), ...mods.map(m => path.join(game, 'Mods', m + '.json'))].map(time).join() : '',
      })
    }
    case 'config': return assets && read(path.join(assets, 'Configs', name))
    case 'text': return assets && read(path.join(assets, 'Localization', name, 'NON_EVENT.json'))
    case 'mod': return game && read(path.join(game, 'Mods', name))
    case 'save': return read(path.join(userData, 'Saves/Profiles', name))
  }
  return null
}

export function handle(req, res) {
  if (!req.url.startsWith('/host/')) return false
  if (req.url.startsWith('/host/title?')) {
    const q = new URL(req.url, 'http://x').searchParams
    void ask(q.get('system') ?? '', q.get('prompt') ?? '').then(t => {
      res.writeHead(t == null ? 404 : 200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
      res.end(t ?? '')
    })
    return true
  }
  const body = answer(req.url)
  res.writeHead(body == null ? 404 : 200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(body ?? 'null')
  return true
}
