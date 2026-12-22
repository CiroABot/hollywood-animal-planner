import type { Game, Kind } from './game/types'

/** Labels come from the game's own text; only what it doesn't have is written here. */
const OWN: Record<string, Record<string, string>> = {
  fill: { ENG: 'Fill in', PTB: 'Completar' },
  clashes: { ENG: 'Conflicts', PTB: 'Conflitos' },
  holidays: { ENG: 'Holidays', PTB: 'Feriados' },
  badSave: { ENG: "This file isn't a Hollywood Animal save.", PTB: 'Este arquivo não é um save de Hollywood Animal.' },
  noData: { ENG: "The game's files couldn't be read.", PTB: 'Não foi possível ler os arquivos do jogo.' },
  retry: { ENG: 'Try again', PTB: 'Tentar de novo' },
  none: { ENG: 'Nothing found', PTB: 'Nada encontrado' },
}
export const KIND_KEY: Record<Kind, string> = {
  genre: 'GENRES', setting: 'TAG_SETTING', protagonist: 'PROTAGONIST', antagonist: 'ANTAGONIST',
  supporting: 'SUPPORTING_CHARACTER', theme: 'THEMES_AND_EVENTS', finale: 'FINALE',
}
export const GROUP_KEY = ['FEMALE_TEEN', 'MALE_TEEN', 'FEMALE_YOUNG', 'MALE_YOUNG', 'FEMALE_ADULT', 'MALE_ADULT']

export function wording(game: Game | null, language: string) {
  return {
    own: (key: keyof typeof OWN | string) => OWN[key]?.[language] ?? OWN[key]?.ENG ?? key,
    game: (key: string) => game?.text(key) || key,
  }
}
