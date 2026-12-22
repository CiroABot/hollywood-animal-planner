export const KINDS = ['genre', 'setting', 'protagonist', 'antagonist', 'supporting', 'theme', 'finale'] as const
export type Kind = (typeof KINDS)[number]
/** Same order as the game's AudienceGroupIds. */
export const GROUPS = ['TF', 'TM', 'YF', 'YM', 'AF', 'AM'] as const
export type Group = (typeof GROUPS)[number]

export interface Element {
  id: string
  index: number
  kind: Kind
  name: string
  description: string
  art: number
  commercial: number
  weights: number[]
  /** Score lost when the script has nobody of this kind. */
  needs: { kind: Kind; value: number } | null
  /** Made up in the Trash Pit; a film with one of these is a trash film. */
  trash: boolean
  /** First year it can turn up, or 0 when only the story hands it out. */
  year: number
}

export interface Rules {
  maxScore: number
  bonusPerElement: number
  penalty: number
  groupCap: number
  negativeGenre: number
  negativeSetting: number
  negativeContent: number
  bonusFactor: number
  penaltyFactor: number
  pairSum: number
  pairMin: number
  singleMin: number
  audienceScale: number
  minFraction: number
  trashBase: number
  trashSecond: number
  reach: number[]
  agencyPower: number[]
}

export interface Agency { id: string; name: string; targets: [group: number, score: number][]; quality: number; fromStart: boolean }
export interface Holiday { id: string; name: string; bonus: number[][] }

export interface Game {
  elements: Element[]
  byId: Map<string, Element>
  /** Compatibility from -1 to 1, one row per element. */
  fit: Float32Array
  pairs: Map<string, { art: number; commercial: number }>
  rules: Rules
  shares: number[][]
  agencies: Agency[]
  holidays: Holiday[]
  text: (key: string) => string
}

export interface Script {
  genres: { id: string; share: number }[]
  setting: string | null
  content: string[]
}

export interface Career {
  studio: string
  date: Date
  slots: number
  owned: Set<string>
  banned: Set<string>
  /** Films with each element over the last 500 days. */
  uses: Map<string, number>
  agencies: Set<string>
  /** Trash elements allowed in one script by the studio's policy. */
  trash: number
  films: GameFilm[]
}

/** A film of the studio, as the save has it. */
export interface GameFilm {
  id: string
  title: string
  stage: number
  out: boolean
  release: Date | null
  script: Script
  /** Quality, artistic, commercial. */
  scores: [number, number, number] | null
}

/** A script kept by the player. */
export interface Film {
  id: string
  title: string
  script: Script
  added: number
  /** Written by the release plan, not by the player. */
  auto: boolean
  released: boolean
}
