<script setup lang="ts">
import { computed } from 'vue'
import { rankAgencies, rankHolidays } from '../game/engine'
import type { Film } from '../game/types'
import { busy, byId, edit, fillPlan, films, generate, inPlan, label, made, move, note, plan, planWear, release, removeSlot, repeat, running, score, suggest, takeOut, titling, toPlan } from '../films'
import { career, game, words } from '../state'
import Marks from './Marks.vue'
import Scores from './Scores.vue'

const STAGES = ['STAGE_SCRIPT', 'STAGE_PREPRODUCTION', 'STAGE_PRODUCTION', 'STAGE_POSTPRODUCTION', 'STAGE_RELEASE', 'STAGE_ARCHIVED']
const rows = computed(() => plan.value.map((id, i) => {
  const film = byId(id)
  if (!film) return { i, film: null }
  const r = score(film.script)
  return {
    i, film, scores: [r.quality, r.art, r.commercial] as const, stage: made(film)?.stage,
    agencies: rankAgencies(game.value!, r, career.value?.agencies ?? null).slice(0, 3).map(a => a.item.name),
    holidays: rankHolidays(game.value!, r).slice(0, 3).map(h => h.item.name),
  }
}))
const board = computed(() => films.value.filter(f => !f.released && !inPlan(f.id) && !made(f)))
const rename = (f: Film, e: Event) => (f.title = (e.target as HTMLInputElement).value.trim())
function pick(slot: number, e: Event) {
  const id = (e.target as HTMLSelectElement).value
  if (!id) return
  if (plan.value[slot] === null && !inPlan(id)) plan.value[slot] = id
  else toPlan(id)
}
</script>

<template>
  <section class="full">
    <div class="tools">
      <button v-if="running" class="button" @click="running = false">{{ words.own('stop') }}</button>
      <button v-else class="button" :disabled="!plan.includes(null)" @click="fillPlan">{{ words.own('fillPlan') }}</button>
      <button class="button" @click="plan.push(null)">{{ words.own('addSlot') }}</button>
      <span class="space" />
      <span v-if="note" class="bad">{{ words.own(note) }}</span>
      <span class="dim">{{ words.own('repeat') }}</span>
      <span class="switch"><button v-for="n in 3" :key="n" :class="{ on: repeat === n }" @click="repeat = n">{{ n }}</button></span>
    </div>
    <div class="slots">
      <article v-for="r in rows" :key="r.i" class="slot" :class="{ busy: busy === r.i }">
        <div class="order"><button :disabled="r.i === 0" @click="move(r.i, -1)">▲</button><b>{{ r.i + 1 }}</b><button :disabled="r.i === rows.length - 1" @click="move(r.i, 1)">▼</button></div>
        <template v-if="r.film">
          <div class="what">
            <div class="naming">
              <input :value="r.film.title" :placeholder="label(r.film)" spellcheck="false" maxlength="60" @change="rename(r.film!, $event)" @keydown.enter="($event.target as HTMLInputElement).blur()" />
              <button :disabled="titling.has(r.film.id)" :class="{ waiting: titling.has(r.film.id) }" @click="suggest(r.film!.id)">{{ words.own('write') }}</button>
            </div>
            <Marks :script="r.film.script" :worn="planWear[r.i]" />
          </div>
          <Scores :scores="r.scores!" />
          <p class="list"><i>{{ words.game('CALENDAR_ADVERTISING_SIGN') }}</i>{{ r.agencies!.join(', ') }}</p>
          <p class="list"><i>{{ words.own('holidays') }}</i>{{ r.holidays!.join(', ') }}</p>
          <div class="acts">
            <span v-if="r.stage !== undefined" class="stage">{{ words.game(STAGES[r.stage]) }}</span>
            <button @click="edit(r.film!)">{{ words.game('STAGE_SCRIPT') }}</button>
            <button v-if="r.film.auto && r.stage === undefined" :disabled="busy !== null || running" @click="generate(r.i)">{{ words.own('another') }}</button>
            <button @click="release(r.i)">{{ words.own('released') }}</button>
            <button @click="takeOut(r.i)">{{ words.own('fromPlan') }}</button>
          </div>
        </template>
        <div v-else class="vacant">
          <button class="button" :disabled="busy !== null || running" @click="generate(r.i)">{{ words.own('generate') }}</button>
          <select v-if="board.length" :key="board.length" @change="pick(r.i, $event)"><option value="">{{ words.own('fromBoard') }}</option><option v-for="f in board" :key="f.id" :value="f.id">{{ label(f) }}</option></select>
          <span class="space" /><button v-if="rows.length > 1" class="quiet" @click="removeSlot(r.i)">{{ words.game('DELETE') }}</button>
        </div>
      </article>
    </div>
  </section>
</template>
