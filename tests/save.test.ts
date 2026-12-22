import { describe, expect, it } from 'vitest'
import { freshness, readSave } from '../src/game/save'

const film = (realReleaseDate: string, ...contentIds: string[]) => ({ realReleaseDate, contentIds })
const file = (state: object) => '\uFEFF' + JSON.stringify({ stateJson: { tagPool: [{ Item1: 'DRAMA' }], timePassed: '1017.00:00:00', studioName: 'X', ...state } })

describe('reading a save', () => {
  it('finds the date', () => {
    expect(readSave(file({})).date.toISOString().slice(0, 10)).toBe('1931-10-15')
    expect(readSave(file({ timePassed: '05:00:00' })).date.toISOString().slice(0, 10)).toBe('1929-01-01')
  })
  it('counts only films of the last 500 days that are out', () => {
    const s = readSave(file({ movies: [film('1931-10-01T00:00:00', 'A', 'B'), film('1931-01-01T00:00:00', 'A'), film('1929-02-19T00:00:00', 'A'), film('0001-01-01T00:00:00', 'A')] }))
    expect(Object.fromEntries(s.uses)).toEqual({ A: 2, B: 1 })
  })
  it('takes the state as text too, and the number of places', () => {
    const inner = JSON.parse(file({ persistentVariables: { TAG_SLOT_MAX: 8 } }).slice(1)).stateJson
    expect(readSave(JSON.stringify({ stateJson: JSON.stringify(inner) })).slots).toBe(8)
  })
  it('refuses other files', () => {
    for (const bad of ['', '{', '[]', '{"stateJson":{}}', 'null']) expect(() => readSave(bad)).toThrow()
  })
  it('wears elements out like the game', () => expect([0, 3, 4, 5, 6].map(freshness)).toEqual(['fresh', 'fresh', 'stale', 'stale', 'rotten']))
})
