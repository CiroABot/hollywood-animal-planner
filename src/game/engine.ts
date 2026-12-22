import { GROUPS, type Element, type Game, type Kind, type Script } from './types'

/** Best rating a script may get by its number of story elements (Constants.MAX_SCRIPT_BASELINE). */
const CAPS = [0, 0.5, 0.5, 0.5, 0.5, 0.6, 0.6, 0.7, 0.7, 0.8, 1]
/** Quality, artistic and commercial. Trash films have limits of their own (MoviesManager.GetMaxValueForMovieData). */
export function caps(amount: number, trash: boolean): [number, number, number] {
  if (trash) return [0.6, 0.3, 0.6]
  const c = CAPS[Math.min(amount, CAPS.length - 1)]
  return [c, c, c]
}

export interface Result {
  quality: number
  art: number
  commercial: number
  /** Before the cap and the 0-10 clamp, for comparing options. */
  open: number
  caps: [number, number, number]
  trash: boolean
  audience: number[]
  clashes: { a: Element; b: Element; value: number }[]
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/**
 * The game's own sum (MovieProcessor.CalculateScript*Score).
 * `loose` rates a script that belongs to no film: the game then applies every score condition and forgets the trash penalty.
 */
export function rate(game: Game, script: Script, skill: number, loose = false): Result {
  const { rules, fit } = game
  const size = game.elements.length
  const genres = script.genres.map(g => ({ e: game.byId.get(g.id)!, share: g.share })).filter(g => g.e)
  const setting = script.setting ? game.byId.get(script.setting) : undefined
  const content = script.content.map(id => game.byId.get(id)!).filter(Boolean)
  const list: Element[] = [...genres.map(g => g.e), ...(setting ? [setting] : []), ...content]
  const n = list.length
  const share = list.map((_, i) => (i < genres.length ? genres[i].share : 1))
  const weight = list.map((_, i) => (i < genres.length ? genres.length * genres[i].share : 1))

  const first = clamp01(genres.length ? genres.reduce((sum, g) => sum + g.share * skill, 0) : skill)
  const up = first * rules.bonusPerElement
  const down = n ? (first * rules.penalty) / n : 0

  const average = new Array<number>(n)
  const change = new Array<number>(n)
  let negative = 0
  for (let i = 0; i < n; i++) {
    let sum = 0
    let total = 0
    for (let j = 0; j < n; j++) {
      if (i === j) continue
      const value = fit[list[i].index * size + list[j].index]
      let w = 1
      if (value >= 0) {
        if (list[j].kind === 'genre') w = weight[j]
      } else if (list[j].kind === 'genre') w = rules.negativeGenre * share[j]
      else if (list[j].kind === 'setting') w = rules.negativeSetting
      else w = rules.negativeContent
      sum += value * w
      total += w
    }
    average[i] = n <= 1 ? sum : sum / total
    change[i] = (average[i] >= 0 ? up : down) * average[i] * weight[i]
    if (average[i] < 0) negative += change[i]
  }

  // An element that clashes with a worse one is dragged down to its level.
  let compatibility = 0
  for (let i = 0; i < n; i++) {
    let worst = -1
    for (let j = 0; j < n; j++)
      if (i !== j && fit[list[i].index * size + list[j].index] < 0 && (worst < 0 || average[j] < average[worst])) worst = j
    compatibility += worst >= 0 && average[i] > average[worst] ? down * average[worst] * weight[i] : change[i]
  }
  compatibility *= compatibility >= 0 ? rules.bonusFactor : rules.penaltyFactor

  let base = first + compatibility
  for (const e of list) if (e.needs && (loose || !content.some(c => c.kind === e.needs!.kind && c !== e))) base += e.needs.value
  const trash = content.some(e => e.trash)
  if (trash && !loose) base = clamp01(base) * rules.trashBase
  const second = clamp01(base)

  const clash = first > 0 ? -negative / (first * rules.penalty) : 0
  const bonus = (v: number) => (v / rules.maxScore) * (v >= 0 ? 1 - clash : 1 + clash)
  const group = (sum: number) => Math.max(-rules.groupCap, Math.min(rules.groupCap, sum))
  const [genreArt, genreCommercial] = genreBonus(game, genres)
  // A second trash element counts for less.
  const firstTrash = content.find(e => e.trash)
  const power = (e: Element) => (e.trash && e !== firstTrash ? rules.trashSecond : 1)
  const art = bonus(genreArt) + group(setting ? bonus(setting.art) : 0) + group(content.reduce((s, e) => s + bonus(e.art * power(e)), 0))
  const commercial = bonus(genreCommercial) + group(setting ? bonus(setting.commercial) : 0) + group(content.reduce((s, e) => s + bonus(e.commercial * power(e)), 0))

  const limit = caps(content.length, trash)
  const clashes: Result['clashes'] = []
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const value = Math.min(fit[list[i].index * size + list[j].index], fit[list[j].index * size + list[i].index])
      if (value < 0) clashes.push({ a: list[i], b: list[j], value })
    }
  clashes.sort((x, y) => x.value - y.value)

  return {
    quality: Math.min(second, limit[0]),
    art: Math.min(clamp01(second + art), limit[1]),
    commercial: Math.min(clamp01(second + commercial), limit[2]),
    open: base + (art + commercial) / 2,
    caps: limit,
    trash,
    audience: audience(game, list, share),
    clashes,
  }
}

function genreBonus(game: Game, genres: { e: Element; share: number }[]): [number, number] {
  if (!genres.length) return [0, 0]
  const top = [...genres].sort((a, b) => b.share - a.share)
  const { pairSum, pairMin, singleMin } = game.rules
  if (top.length > 1 && top[0].share + top[1].share + 0.0001 >= pairSum && top[1].share + 0.0001 >= pairMin) {
    const pair = game.pairs.get(top[0].e.id + '|' + top[1].e.id)
    return pair ? [pair.art, pair.commercial] : [0, 0]
  }
  return top[0].share >= singleMin ? [top[0].e.art, top[0].e.commercial] : [0, 0]
}

/** How much of each group stays for the film, 0 to 1 (GetDropRates). */
function audience(game: Game, list: Element[], share: number[]): number[] {
  const sums = GROUPS.map((_, g) => list.reduce((s, e, i) => s + e.weights[g] * share[i], 0))
  const lift = Math.max(0, 1 - Math.min(...sums))
  const total = sums.reduce((s, v) => s + v + lift, 0)
  return sums.map(v => clamp01(((v + lift) / total) * game.rules.audienceScale))
}

/** People a campaign or a holiday brings in, in the game's own units. */
function draw(game: Game, r: Result, group: number, score: number) {
  return game.rules.reach[score] * game.shares[group][score] * r.audience[group] * [r.quality, r.art, r.commercial][score]
}
export function rankAgencies(game: Game, r: Result, open: Set<string> | null) {
  return game.agencies
    .filter(a => !open || a.fromStart || open.has(a.id))
    .map(a => ({ item: a, value: game.rules.agencyPower[a.quality] * a.targets.reduce((s, [g, k]) => s + draw(game, r, g, k), 0) }))
    .sort((a, b) => b.value - a.value)
}
export function rankHolidays(game: Game, r: Result) {
  return game.holidays
    .map(h => ({ item: h, value: h.bonus.reduce((s, row, g) => s + row.reduce((t, b, k) => t + b * draw(game, r, g, k), 0), 0) }))
    .sort((a, b) => b.value - a.value)
}

export const single = (kind: Kind) => kind === 'setting' || kind === 'protagonist' || kind === 'antagonist' || kind === 'finale'

export function kindOf(game: Game, script: Script, kind: Kind): string[] {
  if (kind === 'genre') return script.genres.map(g => g.id)
  if (kind === 'setting') return script.setting ? [script.setting] : []
  return script.content.filter(id => game.byId.get(id)?.kind === kind)
}

export function add(game: Game, script: Script, id: string): Script {
  const e = game.byId.get(id)!
  if (e.kind === 'genre') return { ...script, genres: split([...script.genres.map(g => g.id), id]) }
  if (e.kind === 'setting') return { ...script, setting: id }
  return { ...script, content: [...script.content.filter(c => !single(e.kind) || game.byId.get(c)!.kind !== e.kind), id] }
}
export function remove(script: Script, id: string): Script {
  if (script.genres.some(g => g.id === id)) return { ...script, genres: split(script.genres.filter(g => g.id !== id).map(g => g.id)) }
  return { ...script, setting: script.setting === id ? null : script.setting, content: script.content.filter(c => c !== id) }
}
/** Even shares in steps of 5%. */
function split(ids: string[]) {
  const step = Math.floor(20 / Math.max(ids.length, 1))
  const rest = 20 - step * ids.length
  return ids.map((id, i) => ({ id, share: (step + (i < rest ? 1 : 0)) / 20 }))
}
export function shift(game: Game, script: Script, id: string, by: number): Script {
  const least = Math.round(game.rules.minFraction * 20)
  const shares = script.genres.map(g => ({ id: g.id, n: Math.round(g.share * 20) }))
  const me = shares.find(g => g.id === id)!
  const others = shares.filter(g => g !== me).sort((a, b) => (by > 0 ? b.n - a.n : a.n - b.n))
  const other = others.find(g => by < 0 || g.n - by >= least)
  if (!other || me.n + by < least) return script
  me.n += by
  other.n -= by
  return { ...script, genres: shares.map(g => ({ id: g.id, share: g.n / 20 })) }
}

/** Fills the empty places, leaving what is already chosen alone. */
export function complete(game: Game, script: Script, skill: number, slots: number, pool: Element[]): Script {
  const of = (k: Kind) => pool.filter(e => e.kind === k)
  const picks = { genre: of('genre'), setting: of('setting'), protagonist: of('protagonist'), antagonist: of('antagonist'), finale: of('finale'), more: pool.filter(e => e.kind === 'supporting' || e.kind === 'theme') }
  const has = (k: Kind) => kindOf(game, script, k).length > 0
  const open: (Element[])[] = []
  let left = slots - script.content.length
  if (!has('setting')) open.push(picks.setting)
  for (const k of ['protagonist', 'antagonist', 'finale'] as const) if (!has(k) && left > 0) open.push(picks[k]), left--
  while (left-- > 0) open.push(picks.more)
  const places = open.filter(p => p.length)

  const value = (s: Script) => rate(game, s, skill).open
  let best = script
  let top = -Infinity
  for (const genre of has('genre') ? [null] : picks.genre) {
    const start = genre ? { ...script, genres: [{ id: genre.id, share: 1 }] } : script
    const chosen: (Element | null)[] = places.map(() => null)
    const build = () => chosen.reduce((s, e) => (e ? add(game, s, e.id) : s), start)
    let score = -Infinity
    // Fill once, then revisit each place until nothing improves.
    for (let round = 0, better = true; better && round < 6; round++) {
      better = false
      for (let i = 0; i < places.length; i++) {
        const before = chosen[i]
        let keep = before
        for (const e of places[i]) {
          if (chosen.includes(e) || start.content.includes(e.id)) continue
          chosen[i] = e
          const v = value(build())
          if (keep === null || v > score + 1e-9) (score = v), (keep = e), (better = true)
        }
        chosen[i] = keep
        if (keep !== before) score = value(build())
      }
    }
    const made = build()
    const v = value(made)
    if (v > top) (top = v), (best = made)
  }
  return best
}
