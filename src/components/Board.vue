<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Film, GameFilm } from '../game/types'
import { drop, edit, films, inPlan, label, made, score, toPlan } from '../films'
import { career, fold, game, ui, words } from '../state'
import Marks from './Marks.vue'
import Scores from './Scores.vue'

const query = ref('')
const sort = ref<'date' | 'rating'>('date')
const sure = ref<string | null>(null)
const STAGES = ['STAGE_SCRIPT', 'STAGE_PREPRODUCTION', 'STAGE_PRODUCTION', 'STAGE_POSTPRODUCTION', 'STAGE_RELEASE', 'STAGE_ARCHIVED']

interface Card { id: string; title: string; film?: Film; game?: GameFilm; scores: readonly [number, number, number] | null; script: Film['script']; when: number }
const mine = (f: Film): Card => { const r = score(f.script); return { id: f.id, title: label(f), film: f, script: f.script, scores: [r.quality, r.art, r.commercial], when: f.added } }
const theirs = (g: GameFilm): Card => ({ id: g.id, title: g.title, game: g, script: g.script, scores: g.scores, when: g.release?.getTime() ?? 0 })
const columns = computed(() => {
  const own = films.value.filter(f => !made(f))
  const list = [
    { key: 'ideas', name: words.value.own('ideas'), cards: own.filter(f => !f.released && !inPlan(f.id)).map(mine) },
    { key: 'plan', name: words.value.own('plan'), cards: own.filter(f => !f.released && inPlan(f.id)).map(mine) },
    ...STAGES.map((key, i) => ({ key, name: words.value.game(key), cards: [...(career.value?.films ?? []).filter(g => g.stage === i).map(theirs), ...(i === 5 ? own.filter(f => f.released).map(mine) : [])] })),
  ]
  const q = fold(query.value)
  const hit = (c: Card) => !q || fold(c.title).includes(q) || [...c.script.genres.map(g => g.id), c.script.setting ?? '', ...c.script.content].some(id => fold(game.value!.byId.get(id)?.name ?? '').includes(q))
  const rank = (c: Card) => (sort.value === 'date' ? c.when : c.scores ? c.scores[0] + c.scores[1] + c.scores[2] : 0)
  return list.map(c => ({ ...c, cards: c.cards.filter(hit).sort((a, b) => rank(b) - rank(a)) })).filter(c => c.cards.length || c.key === 'ideas')
})
function remove(id: string) { if (sure.value === id) { drop(id); sure.value = null } else sure.value = id }
const day = (g: GameFilm) => g.release?.toLocaleDateString(ui.language === 'PTB' ? 'pt-BR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
</script>

<template>
  <section class="full">
    <div class="tools">
      <input v-model="query" type="search" :placeholder="words.game('PLACEHOLDER_FIND')" spellcheck="false" />
      <span class="switch">
        <button :class="{ on: sort === 'date' }" @click="sort = 'date'">{{ words.own('date') }}</button>
        <button :class="{ on: sort === 'rating' }" @click="sort = 'rating'">{{ words.game('ARCHIVE_POPUP_FILTER_RATING') }}</button>
      </span>
    </div>
    <div class="columns" @mouseleave="sure = null">
      <div v-for="c in columns" :key="c.key" class="column">
        <h3>{{ c.name }}<b>{{ c.cards.length }}</b></h3>
        <article v-for="k in c.cards" :key="k.id" class="film">
          <button class="open" @click="edit({ id: k.id, title: k.film ? k.film.title : k.title, script: k.script })">
            <strong>{{ k.title }}</strong>
            <small v-if="k.game && day(k.game)">{{ day(k.game) }}</small>
            <Marks :script="k.script" />
            <Scores v-if="k.scores" :scores="k.scores" />
          </button>
          <div v-if="k.film" class="acts">
            <button v-if="!k.film.released && !inPlan(k.id)" @click="toPlan(k.id)">{{ words.own('toPlan') }}</button>
            <button :class="{ bad: sure === k.id }" @click="remove(k.id)">{{ sure === k.id ? words.own('sure') : words.game('DELETE') }}</button>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
