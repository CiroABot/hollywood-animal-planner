import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { complete, rate } from './game/engine'
import { freshness } from './game/save'
import { KINDS, type Element, type Film, type GameFilm, type Script } from './game/types'
import { banned, career, EMPTY, game, known, pool, script, skill, slots, ui, words } from './state'
import { writeTitle } from './titles'

const KEY = 'planner-films'
interface Stored { films: Film[]; plan: (string | null)[]; repeat: number; open: string | null; title: string }
function load(): Stored {
  const blank: Stored = { films: [], plan: Array(6).fill(null), repeat: 1, open: null, title: '' }
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!s || !Array.isArray(s.films) || !Array.isArray(s.plan)) return blank
    const films = s.films.filter((f: Film) => f?.id && Array.isArray(f.script?.genres) && Array.isArray(f.script?.content))
    const has = (id: unknown) => films.some((f: Film) => f.id === id)
    return { ...blank, ...s, films, plan: s.plan.map((id: string | null) => (has(id) ? id : null)), open: has(s.open) ? s.open : null }
  } catch { return blank }
}
const start = load()
export const films = ref<Film[]>(start.films)
export const plan = ref<(string | null)[]>(start.plan)
export const repeat = ref(start.repeat)
/** The kept film being edited, if any, and the title in the field. */
export const open = ref<string | null>(start.open)
export const title = ref(start.title)
watch([films, plan, repeat, open, title], () => localStorage.setItem(KEY, JSON.stringify({ films: films.value, plan: plan.value, repeat: repeat.value, open: open.value, title: title.value })), { deep: true })

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
export const byId = (id: string | null) => films.value.find(f => f.id === id)
const elements = (s: Script) => [...s.genres.map(g => g.id), ...(s.setting ? [s.setting] : []), ...s.content]
const mark = (s: Script) => [s.setting ?? '', ...[...s.content].sort()].join('|')

/** A kept script the studio went on to make: the save takes over from there. */
export function made(f: Film): GameFilm | undefined {
  return f.script.content.length ? career.value?.films.find(g => mark(g.script) === mark(f.script)) : undefined
}
export const inPlan = (id: string) => plan.value.includes(id)
export const label = (f: Film) => f.title || words.value.own('film') + ' ' + (plan.value.indexOf(f.id) >= 0 ? plan.value.indexOf(f.id) + 1 : '')
export const score = (s: Script) => rate(game.value!, s, skill.value)

// --- the script on the first screen

const same = (a: Script, b: Script) => JSON.stringify(a) === JSON.stringify(b)
export const saved = computed(() => { const f = byId(open.value); return !!f && same(f.script, script.value) && f.title === title.value.trim() })
export function keep() {
  const f = byId(open.value)
  if (f) Object.assign(f, { script: script.value, title: title.value.trim(), auto: false })
  else {
    const film: Film = { id: newId(), title: title.value.trim(), script: script.value, added: Date.now(), auto: false, released: false }
    films.value.push(film)
    open.value = film.id
  }
}
export function edit(f: { id: string; title: string; script: Script }) {
  script.value = known(game.value!, f.script)
  title.value = f.title
  open.value = byId(f.id) ? f.id : null
  ui.view = 'script'
}
export function clear() { script.value = EMPTY; title.value = ''; open.value = null }

export function drop(id: string) {
  films.value = films.value.filter(f => f.id !== id)
  plan.value = plan.value.map(p => (p === id ? null : p))
  if (open.value === id) open.value = null
}

// --- the release plan

export function toPlan(id: string) {
  if (inPlan(id)) return
  const at = plan.value.indexOf(null)
  if (at >= 0) plan.value[at] = id
  else plan.value.push(id)
}
/** A film the plan came up with goes away; one from the board goes back to it. */
export function takeOut(slot: number) {
  const f = byId(plan.value[slot])
  plan.value[slot] = null
  if (f?.auto) drop(f.id)
}
export function move(slot: number, by: number) {
  const to = slot + by
  if (to < 0 || to >= plan.value.length) return
  ;[plan.value[slot], plan.value[to]] = [plan.value[to], plan.value[slot]]
}
export function removeSlot(slot: number) { takeOut(slot); plan.value.splice(slot, 1) }
export function release(slot: number) {
  const f = byId(plan.value[slot])
  if (!f) return
  f.released = true
  f.auto = false
  plan.value[slot] = null
}

/** How worn each element will be when its turn comes. */
export const planWear = computed(() => {
  const count = new Map(career.value?.uses)
  return plan.value.map(id => {
    const worn = new Map<string, 'stale' | 'rotten'>()
    for (const e of byId(id)?.script.content ?? []) {
      const n = count.get(e) ?? 0
      const f = freshness(n)
      if (f !== 'fresh') worn.set(e, f)
      count.set(e, n + 1)
    }
    return worn
  })
})

export const busy = ref<number | null>(null)
export const running = ref(false)

function write(slot: number) {
  const g = game.value!
  const old = byId(plan.value[slot])
  const count = new Map<string, number>()
  plan.value.forEach((id, i) => { if (i !== slot) for (const e of elements(byId(id)?.script ?? EMPTY)) count.set(e, (count.get(e) ?? 0) + 1) })
  // Asking for another film steers away from the one it replaces.
  for (const e of elements(old?.script ?? EMPTY)) count.set(e, (count.get(e) ?? 0) + repeat.value)
  const uses = (e: Element) => count.get(e.id) ?? 0
  const usable = pool.value.filter(e => !e.trash && !banned(e.id) && freshness((career.value?.uses.get(e.id) ?? 0) + uses(e)) === 'fresh')
  const choice = KINDS.flatMap(k => {
    const all = (usable.some(e => e.kind === k) ? usable : pool.value.filter(e => !e.trash)).filter(e => e.kind === k)
    const free = all.filter(e => uses(e) < repeat.value)
    const need = k === 'supporting' || k === 'theme' ? Math.min(slots.value, all.length) : 1
    // When a kind runs out, repeat the ones seen least.
    return free.length >= need ? free : [...free, ...all.filter(e => !free.includes(e)).sort((a, b) => uses(a) - uses(b)).slice(0, need - free.length)]
  })
  const made = complete(g, EMPTY, skill.value, slots.value, choice)
  if (old) drop(old.id)
  const film: Film = { id: newId(), title: '', script: made, added: Date.now(), auto: true, released: false }
  films.value.push(film)
  plan.value[slot] = film.id
  return film.id
}
const breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(r, 60) })

export async function generate(slot: number) {
  const before = plan.value[slot]
  busy.value = slot
  await breathe()
  try {
    // The plan may have been rearranged meanwhile.
    if (slot < plan.value.length && plan.value[slot] === before) void suggest(write(slot), true)
  } finally { busy.value = null }
}
export async function fillPlan() {
  running.value = true
  for (let i = 0; i < plan.value.length && running.value; i++) if (!plan.value[i]) await generate(i)
  running.value = false
}

// --- titles

export const titling = reactive(new Set<string>())
export const note = shallowRef('')
let queue: Promise<unknown> = Promise.resolve()
let silent = false
let noteTimer = 0
function say(key: string) { note.value = key; clearTimeout(noteTimer); noteTimer = window.setTimeout(() => (note.value = ''), 6000) }

const taken = () => [...films.value.map(f => f.title), ...(career.value?.films.map(f => f.title) ?? []), title.value].filter(Boolean)

/** One at a time: a local model answers slowly when asked for several titles at once. */
export function suggest(id: string | null, quiet = false): Promise<void> {
  if (quiet && silent) return Promise.resolve()
  const tag = id ?? 'open'
  if (titling.has(tag)) return Promise.resolve()
  titling.add(tag)
  const job = queue.then(async () => {
    const f = byId(id)
    if (id && !f) return
    const t = await writeTitle(game.value!, f?.script ?? script.value, taken(), ui.language, ui.live)
    if (t === 'none') { silent = true; if (!quiet) say('noModel') }
    else if (t === null) { if (!quiet) say('noTitle') }
    else {
      silent = false
      const now = byId(id)
      // A title typed meanwhile wins over an automatic one.
      if (now) { if (!quiet || !now.title) now.title = t }
      else if (!id) title.value = t
      if (id && open.value === id) title.value = t
    }
  }).catch(e => console.error(e)).finally(() => titling.delete(tag))
  queue = job
  return job as Promise<void>
}
