<script setup lang="ts">
import { computed } from 'vue'
import { rankAgencies, rankHolidays } from '../game/engine'
import { career, game, isEmpty, result, ui, words } from '../state'
import { GROUP_KEY } from '../words'

const floor = (v: number) => { const n = Math.floor(v * 100 + 1e-6) / 10; return n >= 10 ? '10' : n.toFixed(1) }
const scores = computed(() => [['QUALITY', result.value!.quality], ['RESULT_ARTISTIC', result.value!.art], ['RESULT_COMMERCIAL', result.value!.commercial]] as const)
const capped = computed(() => scores.value.some((s, i) => s[1] >= result.value!.caps[i] - 1e-6 && result.value!.caps[i] < 1))
const limit = computed(() => [...new Set(result.value!.caps)].length > 1 ? result.value!.caps.map(c => c * 10).join(' / ') : String(result.value!.caps[0] * 10))
const agencies = computed(() => rankAgencies(game.value!, result.value!, career.value?.agencies ?? null).slice(0, 4))
const holidays = computed(() => rankHolidays(game.value!, result.value!).slice(0, 3))
const part = (list: { value: number }[], v: number) => (list[0].value > 0 ? (v / list[0].value) * 100 : 0) + '%'
const clashes = computed(() => result.value!.clashes.slice(0, 6))
</script>

<template>
  <div v-if="result" class="panel results">
    <label class="skill"><span>{{ words.game('PROFESSION_SCRIPTWRITER') }}</span><input v-model.number="ui.skill" type="range" min="0.1" max="10" step="0.1" /><b>{{ ui.skill.toFixed(1) }}</b></label>
    <div class="scores">
      <div v-for="[key, v] in scores" :key="key"><b>{{ isEmpty ? '–' : floor(v) }}</b><span>{{ words.game(key) }}</span></div>
    </div>
    <p v-if="capped && !isEmpty" class="limit">{{ words.game('MARKS_CAP_SCRIPT_SCREEN_CAPTION') }}: {{ limit }}</p>
    <template v-if="!isEmpty">
      <template v-if="clashes.length">
        <h3>{{ words.own('clashes') }}</h3>
        <ul class="clashes"><li v-for="c in clashes" :key="c.a.id + c.b.id" :class="{ hard: c.value <= -1 }">{{ c.a.name }} <i>×</i> {{ c.b.name }}</li></ul>
      </template>
      <h3>{{ words.game('AUDIENCE_LABEL') }}</h3>
      <div class="bars"><div v-for="(v, i) in result.audience" :key="i"><span>{{ words.game(GROUP_KEY[i]) }}</span><u><s :style="{ width: v * 100 + '%' }" /></u><b>{{ Math.round(v * 100) }}%</b></div></div>
      <div class="two">
        <div><h3>{{ words.game('CALENDAR_ADVERTISING_SIGN') }}</h3><div class="bars plain"><div v-for="a in agencies" :key="a.item.id"><span>{{ a.item.name }}</span><u><s :style="{ width: part(agencies, a.value) }" /></u></div></div></div>
        <div><h3>{{ words.own('holidays') }}</h3><div class="bars plain"><div v-for="h in holidays" :key="h.item.id"><span>{{ h.item.name }}</span><u><s :style="{ width: part(holidays, h.value) }" /></u></div></div></div>
      </div>
    </template>
  </div>
</template>
