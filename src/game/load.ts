import { GROUPS, type Element, type Game, type Kind } from './types'

type Json = Record<string, any>
export interface Sources {
  tags: Json
  fit: Json
  weights: Json
  pairs: Json
  variables: Json
  audience: Json
  agencies: Json
  holidays: Json
  text: Json
  language: string
  /** What the installed mods add, exactly as they carry it. */
  elements?: Json | null
  names?: Json | null
}

const num = (v: unknown) => Number.parseFloat(String(v)) || 0
const plain = (s: string) => s.replace(/<[^>]+>/g, '').replace(/[​‌]/g, '').trim()

/** Lays the mods over the game files the same way they do it in the game. */
export function applyMods(s: Sources): Sources {
  const text: Record<string, string> = {}
  for (const [key, at] of Object.entries(s.text.IdMap as Record<string, number>)) text[key] = s.text.locStrings[at] ?? ''
  for (const [key, row] of Object.entries((s.names?.strings?.[s.language]?.NON_EVENT ?? {}) as Record<string, [number, string]>))
    if (key in text) text[key] = row[1]
  for (const [key, value] of Object.entries((s.names?.add?.NON_EVENT ?? {}) as Record<string, string>)) text[key] = value

  const mod = s.elements
  if (!mod) return { ...s, text }
  const written = s.language in mod.texts
  for (const [key, value] of Object.entries((mod.texts[s.language] ?? mod.texts.ENG) as Record<string, string>)) if (written || !text[key]) text[key] = value

  const tags = { ...s.tags, ...mod.tags }
  for (const [id, change] of Object.entries(mod.patch as Json)) if (tags[id]) tags[id] = { ...tags[id], ...change, parameters: { ...tags[id].parameters, ...change.parameters } }

  const fit: Json = {}
  for (const id in s.fit) fit[id] = { ...s.fit[id] }
  const order: string[] = [...mod.order, ...Object.keys(mod.fit)]
  for (const [id, line] of Object.entries(mod.fit as Record<string, string>)) {
    const row: Json = {}
    order.forEach((other, i) => {
      if (other === id) return
      row[other] = +line[i]
      if (fit[other]) fit[other][id] = +line[i]
    })
    fit[id] = row
  }
  return { ...s, text, tags, fit, weights: { ...s.weights, ...mod.weights } }
}

const KIND: Record<number, Kind> = { 2: 'protagonist', 4: 'supporting', 8: 'antagonist', 16: 'theme', 32: 'theme', 64: 'finale' }
const TRASH = 16

export function buildGame(raw: Sources): Game {
  const s = applyMods(raw)
  const text = (key: string) => plain(s.text[key] ?? '')
  const elements: Element[] = []
  for (const [id, t] of Object.entries(s.tags)) {
    const need = (t.scoreConditions as Json[]).map(c => /^NOT CATEGORY:(\w+):/.exec(c.condition) && c.affectedScore === 0 && { kind: RegExp.$1.toLowerCase() as Kind, value: num(c.value) }).find(Boolean)
    const from = />=?(?:\d\d-\d\d-)?(\d{4})/.exec(t.parameters?.Condition ?? '')
    const other = /DATE:(\d{4})$/.exec(t.parameters?.Condition ?? '')
    elements.push({
      id, index: elements.length,
      kind: t.type === 0 ? 'genre' : t.type === 1 ? 'setting' : KIND[t.category],
      name: text(id) || id, description: text(id + '_DESCRIPTION'),
      art: num(t.artValue), commercial: num(t.commercialValue),
      weights: GROUPS.map(g => num(s.weights[id]?.weights?.[g])),
      needs: need || null,
      trash: (t.behaviours & TRASH) > 0,
      year: +(from?.[1] ?? other?.[1] ?? 0),
    })
  }
  const n = elements.length
  const fit = new Float32Array(n * n)
  for (const a of elements) for (const b of elements) fit[a.index * n + b.index] = (num(s.fit[a.id]?.[b.id] ?? 3) - 3) / 2

  const pairs: Game['pairs'] = new Map()
  for (const a in s.pairs) for (const b in s.pairs[a]) pairs.set(a + '|' + b, { commercial: num(s.pairs[a][b].Item1), art: num(s.pairs[a][b].Item2) })

  const v = (key: string) => String(s.variables[key]?.Value ?? '')
  const list = (key: string) => v(key).split(';').filter(x => x.trim()).map(num)
  const people = num(v('all_audience'))
  const vowel = ['baseWeight', 'artWeight', 'commercialWeight']
  return {
    elements, byId: new Map(elements.map(e => [e.id, e])), fit, pairs, text,
    rules: {
      maxScore: num(v('max_score')), bonusPerElement: num(v('max_value_change_per_content_tag')), penalty: num(v('max_negative_value_script_change')),
      groupCap: num(v('max_value_change_per_tag_type_group')), negativeGenre: num(v('negative_genres_weight')), negativeSetting: num(v('negative_setting_weight')), negativeContent: num(v('negative_content_weight')),
      bonusFactor: num(v('script_content_tag_compatibility_bonus_sum_multiplier')), penaltyFactor: num(v('script_content_tag_compatibility_penalty_sum_multiplier')),
      pairSum: num(v('genres_pair_sum')), pairMin: num(v('genres_pair_min')), singleMin: num(v('genres_unpaired_min')),
      audienceScale: num(v('release_magic_number')), trashBase: num(v('trash_baseline_modificator')), trashSecond: num(v('trash_second_tag_power')), minFraction: num(v('min_genre_fraction')),
      reach: ['base', 'art', 'com'].map(k => people * num(v(k + '_audience_fraction'))), agencyPower: list('ads_efficiency'),
    },
    shares: GROUPS.map(g => vowel.map(k => num(s.audience[g]?.[k]))),
    agencies: Object.entries(s.agencies).filter(([, a]) => a.isVisibleFromStart || a.hasEnableDate).map(([id, a]) => ({
      id, name: text(id) || id, quality: a.quality, fromStart: a.isVisibleFromStart, targets: a.audiences.map((t: Json) => [t.id, t.scoreType]),
    })),
    holidays: Object.keys(s.holidays).map(id => ({ id, name: text(id) || id, bonus: GROUPS.map(g => [0, 1, 2].map(k => num(s.holidays[id].audienceBonuses[g + '|' + k]))) })),
  }
}
