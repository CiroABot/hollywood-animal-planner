<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { kindOf } from '../game/engine'
import { KINDS } from '../game/types'
import { banned, career, fits, game, options, script, toggle, ui, wear, words } from '../state'
import { KIND_KEY } from '../words'
import Picture from './Picture.vue'

const counts = computed(() => KINDS.map(k => (game.value ? kindOf(game.value, script.value, k).length : 0)))
const list = ref<HTMLElement>()
watch(() => ui.kind, () => list.value?.scrollTo(0, 0))
const sign = (v: number) => (Math.abs(v) < 0.005 ? '0' : (v > 0 ? '+' : '−') + Math.abs(v).toFixed(2))
const mark = (id: string) => (banned(id) ? words.value.game('CODEX_TOOLTIP_TITLE') : wear(id) === 'fresh' ? '' : words.value.game(wear(id) === 'stale' ? 'CLICHE_TAG_LABEL' : 'ROTTEN_TAG_LABEL'))
</script>

<template>
  <section class="picker">
    <nav>
      <button v-for="(k, i) in KINDS" :key="k" :class="{ on: !ui.query && ui.kind === k }" @click="ui.kind = k; ui.query = ''">{{ words.game(KIND_KEY[k]) }}<b v-if="counts[i]">{{ counts[i] }}</b></button>
    </nav>
    <div class="tools">
      <input v-model="ui.query" type="search" :placeholder="words.game('PLACEHOLDER_FIND')" spellcheck="false" />
      <span v-if="career" class="switch">
        <button :class="{ on: ui.owned }" @click="ui.owned = true">{{ words.game('ASSOCIATION_POPUP_SIGN_UNLOCKED') }}</button>
        <button :class="{ on: !ui.owned }" @click="ui.owned = false">{{ words.game('ALL') }}</button>
      </span>
    </div>
    <div ref="list" class="cards" :class="{ wide: ui.kind === 'setting' && !ui.query }">
      <button v-for="o in options" :key="o.e.id" class="card" :class="[o.e.kind, { on: o.picked, off: !fits(o.e) }]" :title="o.e.description" :disabled="!fits(o.e)" @click="toggle(o.e)">
        <Picture :id="o.e.id" />
        <span class="name">{{ o.e.name }}</span>
        <span v-if="o.change !== null" class="change" :class="o.change > 0.005 ? 'good' : o.change < -0.005 ? 'bad' : ''">{{ sign(o.change) }}</span>
        <span v-if="mark(o.e.id)" class="mark" :class="banned(o.e.id) ? 'rotten' : wear(o.e.id)" :title="mark(o.e.id)" />
      </button>
      <p v-if="!options.length" class="none">{{ words.own('none') }}</p>
    </div>
  </section>
</template>
