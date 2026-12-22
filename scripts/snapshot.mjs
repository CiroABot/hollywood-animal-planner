/** Copies the numbers the planner needs, mods included, for using the page away from the game. */
import fs from 'node:fs'
import { answer } from '../host/api.mjs'

const out = new URL('../public/snapshot/', import.meta.url)
const get = p => { const a = answer('/host/' + p); return a && JSON.parse(a.replace(/^\uFEFF/, '')) }
const status = get('status')
if (!status.game) throw new Error('Jogo não encontrado. Defina HA_GAME com a pasta "Hollywood Animal".')
const files = { tags: 'TagData', fit: 'TagCompatibilityData', weights: 'TagsAudienceWeights', pairs: 'GenrePairs', audience: 'AudienceGroups', agencies: 'AdsAgents', holidays: 'Holidays' }
const base = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, get(`config/${f}.json`)]))
for (const row of Object.values(base.fit)) for (const k in row) row[k] = +row[k]
const used = /^(max_|negative_|script_content|genres_|release_magic|min_genre|ads_efficiency$|all_audience|trash_baseline|trash_second|base_audience|art_audience|com_audience)/
base.variables = Object.fromEntries(Object.entries(get('config/GameVariables.json')).filter(([k]) => used.test(k)))
base.elements = status.mods.includes('elements') ? get('mod/elements.json') : null
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(new URL('game.json', out), JSON.stringify(base))
const names = status.mods.includes('names') ? get('mod/names.json') : null
const src = ['words.ts', 'App.vue', ...fs.readdirSync(new URL('../src/components/', import.meta.url)).map(f => 'components/' + f)].map(f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')).join()
const labels = new Set(src.match(/\b[A-Z][A-Z_]{2,}\b/g))
for (const lang of ['ENG', 'PTB']) {
  const t = get('text/' + lang)
  const text = Object.fromEntries(Object.entries(t.IdMap).map(([k, i]) => [k, t.locStrings[i] ?? '']))
  for (const [k, row] of Object.entries(names?.strings?.[lang]?.NON_EVENT ?? {})) if (k in text) text[k] = row[1]
  const keep = k => labels.has(k) || base.tags[k.replace(/_DESCRIPTION$/, '')] || base.agencies[k] || base.holidays[k]
  const list = Object.entries(text).filter(([k]) => keep(k))
  fs.writeFileSync(new URL(lang + '.json', out), JSON.stringify({ IdMap: Object.fromEntries(list.map(([k], i) => [k, i])), locStrings: list.map(([, v]) => v) }))
}
console.log('snapshot:', fs.readdirSync(out).map(f => f + ' ' + Math.round(fs.statSync(new URL(f, out)).size / 1024) + ' KB').join(', '))
