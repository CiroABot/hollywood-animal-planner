import { describe, expect, it } from 'vitest'
import { readTitle } from '../src/titles'

const read = (s: string, taken: string[] = [], setting = 'Dust Bowl') => readTitle(s, new Set(taken), setting)
describe('titles from a model', () => {
  it('cleans the answer', () => {
    expect(read('"The Tenant."')).toBe('The Tenant')
    expect(read('Title: Dust and Debt\nIt works because')).toBe('Dust and Debt')
    expect(read('<think>\nhm\n</think>\n\n**14th Street**')).toBe('14th Street')
  })
  it('refuses worn words, known films, repeats and essays', () => {
    for (const t of ['Whispers of Destiny', 'Shadow Strike', 'Grand Hotel', 'the grand hotel', 'Dust Bowl Town', 'Here is a title that fits the story you gave me', 'Paris: A Love Story', '', '***']) expect(read(t), t).toBeNull()
    expect(read('The Tenant', ['tenant'])).toBeNull()
    expect(read('Shane')).toBeNull()
    expect(read('Nine O’Clock in Paris', [], 'Paris')).toBe('Nine O’Clock in Paris')
  })
})
