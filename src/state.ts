import { computed, reactive, shallowRef, watch } from 'vue'
import { add, complete, kindOf, rate, remove, single } from './game/engine'
import { buildGame } from './game/load'
import { freshness, readSave } from './game/save'
import { KINDS, type Career, type Element, type Game, type Kind, type Script } from './game/types'
import * as host from './host'
import { wording } from './words'

const KEY = 'planner'
const stored = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } })()

export const game = shallowRef<Game | null>(null)
export const career = shallowRef<Career | null>(null)
export const saves = shallowRef<host.Status['saves']>([])
export const ui = reactive({
  kind: 'genre' as Kind,
  query: '',
  owned: stored.owned ?? true,
  skill: typeof stored.skill === 'number' ? stored.skill : 5,
  /** Null follows the latest save. */
  save: null as string | null,
  current: null as string | null,
  live: false,
  language: 'ENG',
  error: '' as '' | 'noData' | 'badSave',
  loading: true,
})
export const script = shallowRef<Script>(stored.script ?? { genres: [], setting: null, content: [] })
watch([script, () => ui.skill, () => ui.owned], () => localStorage.setItem(KEY, JSON.stringify({ script: script.value, skill: ui.skill, owned: ui.owned })))

export const words = computed(() => wording(game.value, ui.language))
export const skill = computed(() => ui.skill / 10)
export const slots = computed(() => career.value?.slots ?? 10)
export const result = computed(() => game.value && rate(game.value, script.value, skill.value))
export const isEmpty = computed(() => !script.value.genres.length && !script.value.setting && !script.value.content.length)

/** Unfinished elements have dates past the end of the game. */
const reachable = (e: Element) => e.year < 1950
export const pool = computed(() => {
  if (!game.value) return []
  const c = career.value
  return c && ui.owned ? game.value.elements.filter(e => c.owned.has(e.id)) : game.value.elements.filter(e => reachable(e) || c?.owned.has(e.id))
})
export const chosen = computed(() => new Set(KINDS.flatMap(k => (game.value ? kindOf(game.value, script.value, k) : []))))
export const wear = (id: string) => freshness(career.value?.uses.get(id) ?? 0)
export const banned = (id: string) => career.value?.banned.has(id) ?? false
export const full = computed(() => script.value.content.length >= slots.value)

/** False when there is no room left for it. */
export function fits(e: Element) {
  if (chosen.value.has(e.id) || e.kind === 'setting') return true
  if (e.kind === 'genre') return script.value.genres.length < 4
  return !full.value || (single(e.kind) && kindOf(game.value!, script.value, e.kind).length > 0)
}
export const options = computed(() => {
  const g = game.value
  if (!g || !result.value) return []
  const query = fold(ui.query)
  const now = result.value.open
  return pool.value
    .filter(e => (query ? fold(e.name).includes(query) : e.kind === ui.kind))
    .map(e => {
      const picked = chosen.value.has(e.id)
      const other = picked ? remove(script.value, e.id) : add(g, script.value, e.id)
      const change = rate(g, other, skill.value).open - now
      return { e, picked, change: isEmpty.value ? null : (picked ? -change : change) * 10 }
    })
    .sort((a, b) => +b.picked - +a.picked || (b.change ?? 0) - (a.change ?? 0) || a.e.name.localeCompare(b.e.name))
})
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export function toggle(e: Element) {
  if (!game.value) return
  if (chosen.value.has(e.id)) script.value = remove(script.value, e.id)
  else if (fits(e)) script.value = add(game.value, script.value, e.id)
}
export function fill() {
  if (!game.value) return
  const best = pool.value.filter(e => e.kind === 'genre' || e.kind === 'setting' || (wear(e.id) === 'fresh' && !banned(e.id)))
  script.value = complete(game.value, script.value, skill.value, slots.value, best)
}
export const reset = () => void (script.value = { genres: [], setting: null, content: [] })

function use(g: Game) {
  game.value = g
  const known = (id: string) => g.byId.has(id)
  const s = script.value
  if (s.genres.every(x => known(x.id)) && s.content.every(known) && (!s.setting || known(s.setting))) return
  s.genres.filter(x => !known(x.id)).forEach(x => (script.value = remove(script.value, x.id)))
  script.value = { ...script.value, setting: s.setting && known(s.setting) ? s.setting : null, content: s.content.filter(known) }
}

let stamp = ''
let read = ''
let busy = false
/** Follows the game: a new save, a mod installed or an update shows up here by itself. */
export async function sync() {
  if (busy) return
  busy = true
  try {
    const s = await host.status()
    if (s?.game) {
      ui.live = true
      const mark = s.stamp + s.mods + s.language
      if (mark !== stamp) {
        use(buildGame(await host.live(s)))
        ui.language = s.language
        stamp = mark
      }
      saves.value = s.saves
      const pick = s.saves.find(x => x.id === ui.save) ?? s.saves[0]
      if (pick && pick.id + pick.time !== read) {
        // The game may still be writing the file: keep what we have and try again on the next round.
        try {
          career.value = readSave(await host.save(pick.id))
          ui.current = pick.id
          read = pick.id + pick.time
        } catch { /* next round */ }
      }
      if (!pick) (career.value = null), (ui.current = null), (read = '')
    } else if (!game.value) {
      const raw = await host.snapshot()
      use(buildGame(raw))
      ui.language = raw.language
    }
    ui.error = ui.error === 'noData' ? '' : ui.error
  } catch (e) {
    console.error(e)
    if (!game.value) ui.error = 'noData'
  } finally {
    busy = false
    ui.loading = false
  }
}
export async function openSave(file: File) {
  try {
    career.value = readSave(await file.text())
    ui.error = ''
  } catch { ui.error = 'badSave' }
}
export function follow(id: string) { ui.save = id === saves.value[0]?.id ? null : id; void sync() }
