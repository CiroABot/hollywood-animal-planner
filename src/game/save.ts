import type { Career, GameFilm } from './types'

const DAY = 86_400_000
const num = (v: unknown) => Number.parseFloat(String(v)) || 0
/** The game counts films of the last 500 days against an element. */
const MEMORY = 500 * DAY

export function readSave(json: string): Career {
  const file = JSON.parse(json.replace(/^﻿/, ''))
  const s = typeof file?.stateJson === 'string' ? JSON.parse(file.stateJson) : file?.stateJson
  if (!s || !Array.isArray(s.tagPool)) throw new Error('not a save')
  const date = new Date(Date.UTC(1929, 0, 1) + Number(/^(\d+)\./.exec(s.timePassed ?? '')?.[1] ?? 0) * DAY)
  const uses = new Map<string, number>()
  for (const m of s.movies ?? []) {
    const out = Date.parse(String(m.realReleaseDate).slice(0, 10))
    if (!(out >= date.getTime() - MEMORY && out <= date.getTime())) continue
    for (const id of m.contentIds ?? []) uses.set(id, (uses.get(id) ?? 0) + 1)
  }
  return {
    studio: s.studioName ?? '', date, uses,
    slots: s.persistentVariables?.TAG_SLOT_MAX ?? 5,
    owned: new Set(s.tagPool.map((t: { Item1: string }) => t.Item1)),
    banned: new Set(Object.keys(s.currentTagsInCodex ?? {})),
    agencies: new Set(s.openedAdsAgents ?? []),
    trash: trashLimit(s),
    films: (s.movies ?? []).flatMap(readFilm),
  }
}

/** PolicyManager.GetTrashTagLimit */
function trashLimit(s: any) {
  const m = s.milestones?.POLICY_TRASH_1
  if (m?.finished && !m.locked) return 2
  return s.mainPolicyId === 'POLICY_TRASH' ? 1 : 0
}

const STAGES = ['Script', 'Preproduction', 'Production', 'Postproduction', 'Release']
/** Focus groups and script doctoring happen inside a stage; aborted films are left out. */
const STAGE: Record<number, number> = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 8: 3, 9: 3, 10: 0 }
function readFilm(m: any): GameFilm[] {
  const stage = STAGE[m?.currentStage]
  if (stage === undefined || !Array.isArray(m.contentIds)) return []
  const day = Date.parse(String(m.realReleaseDate).slice(0, 10))
  const planned = Date.parse(String(m.scheduledRelease).slice(0, 10))
  const when = [day, planned].find(t => t > Date.UTC(1900, 0, 1))
  const done = STAGES.slice(0, Math.min(stage, 4) + 1).reverse().map(k => m.stageResults?.[k]).find(r => r && num(r.baseline) > 0)
  const base = done ? num(done.baseline) : 0
  return [{
    id: 'game-' + m.id, title: String(m.name ?? ''), stage, out: !!m.actuallyReleased, release: when === undefined ? null : new Date(when),
    script: {
      genres: (m.genreIdsAndFractions ?? []).map((g: any) => ({ id: String(g.Item1 ?? g.id), share: num(g.Item2 ?? g.fraction) })),
      setting: m.settingIds?.[0] ?? null, content: m.contentIds.map(String),
    },
    scores: done ? [base, base + num(done.artValue), base + num(done.commercialValue)] : null,
  }]
}

export type Freshness = 'fresh' | 'stale' | 'rotten'
export const freshness = (uses: number): Freshness => (uses <= 3 ? 'fresh' : uses >= 6 ? 'rotten' : 'stale')
