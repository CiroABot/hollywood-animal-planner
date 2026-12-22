<script setup lang="ts">
import { words } from '../state'
defineProps<{ scores: readonly [number, number, number] }>()
const floor = (v: number) => { const n = Math.floor(v * 100 + 1e-6) / 10; return n >= 10 ? '10' : n.toFixed(1) }
const KEYS = ['QUALITY', 'RESULT_ARTISTIC', 'RESULT_COMMERCIAL']
</script>
<template><div class="mini"><span v-for="(v, i) in scores" :key="i" :title="words.game(KEYS[i])"><b>{{ floor(Math.max(0, v)) }}</b><i>{{ words.game(KEYS[i]) }}</i></span></div></template>
