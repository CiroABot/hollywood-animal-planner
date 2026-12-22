import type { Career } from './types'

const DAY = 86_400_000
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
  }
}

export type Freshness = 'fresh' | 'stale' | 'rotten'
export const freshness = (uses: number): Freshness => (uses <= 3 ? 'fresh' : uses >= 6 ? 'rotten' : 'stale')
