import type { Game, Kind, Script } from './game/types'

/** The kinds of title studios used, with real ones to set the tone. One is drawn for each try. */
const SHAPES = [
  ['a full sentence someone could say', "It Happened One Night; They Drive by Night; You Can't Take It with You; I Met Him in Paris"],
  ['the main character, named by trade or station', 'The Public Enemy; The Sea Hawk; The Champ; The Good Fairy'],
  ["a person's name with a title or a nickname", 'Little Caesar; Captain Blood; Mr. Deeds Goes to Town; Stella Dallas; Sergeant York'],
  ['a street, a town, a building or a room', 'Grand Hotel; Dodge City; 42nd Street; Waterloo Bridge'],
  ['two short words for the trouble in the story', 'Dark Victory; Black Legion; Bad Company; Hard to Handle'],
  ['a time, a date or an hour', 'Dinner at Eight; Midnight; Thirty Day Princess; Lady for a Day'],
]
/** Pictures a model likes to hand back as if they were new. */
const FAMOUS = `Shane; High Noon; Casablanca; Gone with the Wind; Jane Eyre; Rebecca; Laura; Gilda; The Raven; The Big Sleep; Red River; My Darling Clementine; Rio Bravo; Rio Grande; Stagecoach;
Double Indemnity; Out of the Past; Sunset Boulevard; Notorious; Suspicion; Spellbound; Vertigo; Psycho; The Birds; Rope; The Killers; Key Largo; Scarface; White Heat; The Roaring Twenties; Dead End; Jezebel; Camille; Ninotchka; Grand Illusion;
An American in Paris; Roman Holiday; Sabrina; Funny Face; Top Hat; Swing Time; The Mummy; Dracula; Frankenstein; King Kong; The Wolf Man; The Black Cat; Cat People; Treasure Island; The Sea Wolf; Mutiny on the Bounty; Robin Hood;
The Fighter; Body and Soul; Golden Boy; City Lights; Modern Times; The Gold Rush; The Kid; The Tramp; The Great Dictator; Citizen Kane; The Maltese Falcon; Mildred Pierce; The Grapes of Wrath; The Lady Eve; His Girl Friday; Bringing Up Baby; Holiday; Metropolis; Sunrise; Wings; Cimarron`
const EXAMPLES = new Set([...SHAPES.flatMap(s => s[1].split('; ')), ...FAMOUS.split(/;\s*/)].map(plain))
/** Words that turn any title into the same title. */
const WORN = /\b(shadows?|echo(es)?|whispers?|destiny|heartbeats?|symphony|tapestry|twilight|gambit|triumph|tragedy|secrets?|forbidden|eternal|legacy|embers?|chronicles?|sombras?|ecos?|sussurros?|destino|sinfonia|crep[úu]sculo|segredos?|legado|etern[oa])\b/i
const LANGUAGES: Record<string, string> = { PTB: 'Brazilian Portuguese', FRE: 'French', GER: 'German', SPA: 'Spanish', RUS: 'Russian', UKR: 'Ukrainian', BEL: 'Belarusian', CHN: 'Simplified Chinese', JAP: 'Japanese' }

export function plain(s: string) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^(the|a|an|o|a|os|as)\s+/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() }

/** The title in a model's answer, or null when it isn't one worth using. */
export function readTitle(answer: string, taken: Set<string>, setting: string): string | null {
  const line = answer.replace(/<think>[\s\S]*?<\/think>/g, '').split('\n').map(l => l.trim()).find(Boolean) ?? ''
  const title = line.replace(/^(new )?(title|t[íi]tulo)\s*:\s*/i, '').replace(/^["'“”«»*_\s]+|["'“”«»*_.\s]+$/g, '')
  const key = plain(title)
  if (!key || title.length > 42 || title.split(/\s+/).length > 7 || /[:;|/{}<>]/.test(title)) return null
  if (WORN.test(title) || EXAMPLES.has(key) || taken.has(key)) return null
  // "Dust Bowl Town" is only the setting over again; "Midnight in Paris" is fine.
  return setting && key.startsWith(plain(setting) + ' ') ? null : title
}

export function describe(game: Game, script: Script, short = false) {
  const names = (kinds: Kind[]) => script.content.map(id => game.byId.get(id)).filter(e => e && kinds.includes(e.kind)).map(e => e!.name)
  const lead = names(['protagonist'])[0], villain = names(['antagonist'])[0], more = short ? [] : names(['theme']).slice(0, 2)
  const genres = script.genres.map(g => game.byId.get(g.id)?.name).filter(Boolean).join(' and ')
  const setting = script.setting && game.byId.get(script.setting)?.name
  return [genres || 'Story', setting && `set in: ${setting}`, lead && `main character: ${lead}`, villain && `villain: ${villain}`, more.length && `with: ${more.join(', ')}`].filter(Boolean).join('; ')
}

async function ask(system: string, prompt: string, live: boolean): Promise<string | null> {
  const query = new URLSearchParams({ system, prompt })
  if (live) {
    const r = await fetch('/host/title?' + query)
    return r.ok ? r.text() : null
  }
  // Away from the game there is only the model's own server, which has to allow requests from pages.
  const r = await fetch('http://localhost:1234/v1/chat/completions', {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }], temperature: 0.9, max_tokens: 200 }),
  })
  return r.ok ? (await r.json()).choices?.[0]?.message?.content ?? null : null
}

/** 'none' when there is no model to ask, null when nothing good came out. */
export async function writeTitle(game: Game, script: Script, taken: string[], language: string, live: boolean): Promise<string | 'none' | null> {
  const used = new Set(taken.map(plain))
  const setting = script.setting ? game.byId.get(script.setting)?.name ?? '' : ''
  const tongue = LANGUAGES[language] ? ` Write it in ${LANGUAGES[language]}.` : ''
  const system = 'You title American studio films of the 1930s and 1940s. Answer with one title and nothing else.' + tongue
  let first = Math.floor(Math.random() * SHAPES.length)
  let heard = false
  for (let i = 0; i < 12; i++) {
    const [shape, like] = SHAPES[(first + i) % SHAPES.length]
    let answer: string | null
    try { answer = await ask(system, `Film: ${describe(game, script, i > 5)}.\nKind of title: ${shape}, like ${like}.\nNew title, up to five words:`, live) } catch { answer = null }
    if (answer === null) { if (i > 6 || (!live && !heard)) break; continue }
    heard = true
    const title = readTitle(answer, used, setting)
    if (title) return title
  }
  return heard ? null : 'none'
}
