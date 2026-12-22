import type { Sources } from './game/load'

export interface Status { game: boolean; mods: string[]; language: string; saves: { id: string; name: string; time: number }[]; stamp: string }

const get = async (path: string) => {
  const r = await fetch(path)
  if (!r.ok) throw new Error(path)
  return r
}
const json = (path: string) => get(path).then(r => r.text()).then(t => JSON.parse(t.replace(/^\uFEFF/, '')))

/** Null when the page runs on its own, with no game next to it. */
export async function status(): Promise<Status | null> {
  try {
    const s = await json('/host/status')
    return s && typeof s === 'object' && 'saves' in s ? s : null
  } catch { return null }
}

export async function live(s: Status): Promise<Sources> {
  const file = (name: string) => json('/host/config/' + name + '.json')
  const mod = (name: string) => (s.mods.includes(name) ? json('/host/mod/' + name + '.json') : null)
  const [tags, fit, weights, pairs, variables, audience, agencies, holidays, text, elements, names] = await Promise.all([
    file('TagData'), file('TagCompatibilityData'), file('TagsAudienceWeights'), file('GenrePairs'), file('GameVariables'),
    file('AudienceGroups'), file('AdsAgents'), file('Holidays'), json('/host/text/' + s.language), mod('elements'), mod('names'),
  ])
  return { tags, fit, weights, pairs, variables, audience, agencies, holidays, text, elements, names, language: s.language }
}

/** The copy of the game's numbers that ships with the page. */
export async function snapshot(): Promise<Sources> {
  const language = navigator.language.startsWith('pt') ? 'PTB' : 'ENG'
  const [base, text] = await Promise.all([json('snapshot/game.json'), json(`snapshot/${language}.json`)])
  return { ...base, text, language }
}

export const save = (id: string) => get('/host/save/' + id.split('/').map(encodeURIComponent).join('/')).then(r => r.text())
