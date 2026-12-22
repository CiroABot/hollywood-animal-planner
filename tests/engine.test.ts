import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { add, complete, rate, remove, shift } from '../src/game/engine'
import { buildGame, type Sources } from '../src/game/load'
import type { Script } from '../src/game/types'

const read = (f: string) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
const base = { ...JSON.parse(read('./data/game.json')), text: JSON.parse(read('./data/text.json')), language: 'ENG' } as Sources
const game = buildGame({ ...base, elements: JSON.parse(read('../public/snapshot/game.json')).elements })
const empty: Script = { genres: [], setting: null, content: [] }

describe('the score', () => {
  // Every line was worked out by the game itself, with the mod installed.
  const cases = read('./data/scores.txt').trim().split('\n').map(l => l.split('|'))
  it('matches the game on ' + cases.length + ' scripts', () => {
    let checked = 0
    for (const [skill, genres, setting, content, scores, audience] of cases) {
      const script: Script = { genres: genres.split(',').map(g => ({ id: g.split(':')[0], share: +g.split(':')[1] })), setting: setting || null, content: content ? content.split(',') : [] }
      const [, quality, art, commercial] = scores.split(',').map(Number)
      const r = rate(game, script, +skill, true)
      const at = genres + ' ' + setting + ' ' + content
      expect(r.quality, at).toBeCloseTo(Math.min(quality, r.caps[0]), 3)
      expect(r.art, at).toBeCloseTo(Math.min(art, r.caps[1]), 3)
      expect(r.commercial, at).toBeCloseTo(Math.min(commercial, r.caps[2]), 3)
      const groups = Object.fromEntries(audience.split(',').map(a => a.split(':')))
      ;['TF', 'TM', 'YF', 'YM', 'AF', 'AM'].forEach((g, i) => expect(r.audience[i], at + g).toBeCloseTo(+groups[g], 3))
      checked++
    }
    expect(checked).toBe(600)
  })
  it('stands an empty script', () => {
    const r = rate(game, empty, 0.5)
    expect(r.quality).toBe(0)
    expect(r.audience.every(Number.isFinite)).toBe(true)
  })
  it('caps the rating by the number of elements', () => {
    expect([1, 4, 5, 7, 9, 10, 12].map(n => rate(game, { ...empty, content: game.elements.filter(e => e.kind === 'supporting').slice(0, n).map(e => e.id) }, 1).caps[0])).toEqual([0.5, 0.5, 0.6, 0.7, 0.8, 1, 1])
  })
})

describe('a trash film', () => {
  const plain = add(game, add(game, add(game, empty, 'ACTION'), 'PROTAGONIST_COP'), 'ANTAGONIST_BANDIT')
  const trash = add(game, plain, 'ANTAGONIST_TOASTER_KILLER')
  it('keeps 30% of its quality and has limits of its own', () => {
    const loose = rate(game, trash, 0.8, true), film = rate(game, trash, 0.8)
    expect(film.trash).toBe(true)
    expect(film.quality).toBeCloseTo(Math.min(0.6, loose.open * 0.3), 1)
    expect(film.quality).toBeLessThan(0.3)
    expect(film.caps).toEqual([0.6, 0.3, 0.6])
    expect(rate(game, plain, 0.8).trash).toBe(false)
  })
  it('gets half from the second trash element', () => {
    const c = (...content: string[]) => { const r = rate(game, { genres: [{ id: 'ACTION', share: 1 }], setting: null, content }, 0.5); return r.commercial - r.quality }
    expect(c('THEME_WAR_WITH_SORCERERS', 'EVENTS_SURVIVAL_TOURNAMENT')).toBeLessThan(c('THEME_WAR_WITH_SORCERERS') + 0.05)
  })
})

describe('editing a script', () => {
  it('keeps one protagonist and replaces it', () => {
    const s = add(game, add(game, empty, 'PROTAGONIST_COP'), 'PROTAGONIST_BOXER')
    expect(s.content).toEqual(['PROTAGONIST_BOXER'])
  })
  it('shares genres in steps of 5% that add up to 100%', () => {
    let s = ['DRAMA', 'COMEDY', 'ROMANCE'].reduce((a, g) => add(game, a, g), empty)
    const total = () => Math.round(s.genres.reduce((t, g) => t + g.share, 0) * 100)
    expect(total()).toBe(100)
    for (let i = 0; i < 40; i++) s = shift(game, s, 'DRAMA', 1)
    expect(total()).toBe(100)
    expect(Math.min(...s.genres.map(g => g.share))).toBeCloseTo(0.1)
    for (let i = 0; i < 40; i++) s = shift(game, s, 'DRAMA', -1)
    expect(s.genres[0].share).toBeCloseTo(0.1)
    expect(total()).toBe(100)
    expect(remove(s, 'DRAMA').genres.map(g => g.share)).toEqual([0.5, 0.5])
  })
})

describe('filling the empty places', () => {
  const pool = game.elements.filter(e => e.year && e.year <= 1935)
  it('leaves the choices alone and uses every slot', () => {
    const s = complete(game, add(game, add(game, empty, 'HORROR'), 'PROTAGONIST_ARCHAEOLOGIST'), 0.7, 7, pool)
    expect(s.genres.map(g => g.id)).toEqual(['HORROR'])
    expect(s.content).toContain('PROTAGONIST_ARCHAEOLOGIST')
    expect(new Set(s.content).size).toBe(7)
    expect(rate(game, s, 0.7).clashes).toEqual([])
    expect(rate(game, s, 0.7).open).toBeGreaterThan(0.7)
  })
  it('is quick from an empty script', () => {
    const t = performance.now()
    const s = complete(game, empty, 0.7, 10, pool)
    expect(s.genres.length).toBe(1)
    expect(s.setting).toBeTruthy()
    expect(performance.now() - t).toBeLessThan(1500)
    console.log('completar do zero:', Math.round(performance.now() - t), 'ms', rate(game, s, 0.7).open.toFixed(3))
  })
})

describe('the mods', () => {
  it('works without them', () => {
    const vanilla = buildGame(base)
    expect(vanilla.byId.has('PARIS')).toBe(false)
    expect(game.byId.get('PARIS')!.name).toBe('Paris')
    expect(game.elements.length - vanilla.elements.length).toBe(76)
  })
  it('takes the compatibility both ways', () => {
    const n = game.elements.length, at = (a: string, b: string) => game.fit[game.byId.get(a)!.index * n + game.byId.get(b)!.index]
    expect(at('PROTAGONIST_BOXER', 'DRAMA')).toBe(1)
    expect(at('DRAMA', 'PROTAGONIST_BOXER')).toBe(1)
  })
  it('names every element', () => expect(game.elements.filter(e => e.name === e.id).map(e => e.id)).toEqual([]))
})
