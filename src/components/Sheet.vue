<script setup lang="ts">
import { computed } from 'vue'
import { kindOf, shift } from '../game/engine'
import { KINDS, type Element } from '../game/types'
import { clear, keep, note, open, saved, suggest, title, titling } from '../films'
import { banned, fill, full, game, isEmpty, script, slots, toggle, ui, wear, words } from '../state'
import { KIND_KEY } from '../words'
import Picture from './Picture.vue'

const rows = computed(() => KINDS.map(k => ({ kind: k, items: kindOf(game.value!, script.value, k).map(id => game.value!.byId.get(id)!) as Element[] })))
const share = (id: string) => Math.round((script.value.genres.find(g => g.id === id)?.share ?? 0) * 100)
const done = computed(() => full.value && !!script.value.setting && script.value.genres.length > 0)
const nudge = (id: string, by: number) => (script.value = shift(game.value!, script.value, id, by))
</script>

<template>
  <div class="sheet panel">
    <div class="head">
      <h2>{{ words.game('STAGE_SCRIPT') }}</h2>
      <span class="count" :class="{ over: script.content.length > slots }">{{ script.content.length }}/{{ slots }}</span>
      <span class="space" />
      <button :disabled="done" @click="fill">{{ words.own('fill') }}</button>
      <button :disabled="isEmpty && !title && !open" @click="clear">{{ words.game('RESET_CINEMA_SETTING_BUTTON') }}</button>
    </div>
    <div class="naming">
      <input v-model="title" :placeholder="words.own('name')" spellcheck="false" maxlength="60" />
      <button :disabled="isEmpty || titling.has('open')" :class="{ waiting: titling.has('open') }" @click="suggest(null)">{{ words.own('write') }}</button>
      <button :disabled="isEmpty || saved" @click="keep">{{ words.game('SAVE') }}</button>
    </div>
    <p v-if="note" class="bad">{{ words.own(note) }}</p>
    <div v-for="r in rows" :key="r.kind" class="row">
      <button class="kind" @click="ui.kind = r.kind; ui.query = ''">{{ words.game(KIND_KEY[r.kind]) }}</button>
      <div class="picks">
        <span v-for="e in r.items" :key="e.id" class="pick" :class="[e.kind, banned(e.id) ? 'rotten' : wear(e.id)]">
          <button class="body" :title="e.description" @click="toggle(e)"><Picture v-if="e.kind !== 'setting'" :id="e.id" />{{ e.name }}</button>
          <template v-if="r.kind === 'genre' && r.items.length > 1">
            <button class="step" @click="nudge(e.id, -1)">−</button><em>{{ share(e.id) }}%</em><button class="step" @click="nudge(e.id, 1)">+</button>
          </template>
        </span>
      </div>
    </div>
  </div>
</template>
