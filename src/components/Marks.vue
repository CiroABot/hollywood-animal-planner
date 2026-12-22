<script setup lang="ts">
import { computed } from 'vue'
import type { Script } from '../game/types'
import { game, wear } from '../state'
import Picture from './Picture.vue'
const p = defineProps<{ script: Script; worn?: Map<string, string> }>()
const top = computed(() => [...p.script.genres.map(g => g.id), ...(p.script.setting ? [p.script.setting] : [])].map(id => game.value!.byId.get(id)?.name).filter(Boolean).join(', '))
const items = computed(() => p.script.content.map(id => game.value!.byId.get(id)).filter(e => !!e).map(e => ({ e: e!, wear: p.worn ? p.worn.get(e!.id) ?? '' : wear(e!.id) })))
</script>
<template>
  <p class="about">{{ top }}</p>
  <div class="marks"><span v-for="i in items" :key="i.e.id" :class="[i.wear, { trash: i.e.trash }]" :title="i.e.name"><Picture :id="i.e.id" /></span></div>
</template>
