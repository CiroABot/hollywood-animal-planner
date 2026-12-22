<script setup lang="ts">
import { ref, watch } from 'vue'
const p = defineProps<{ id: string }>()
const ok = ref(true)
watch(() => p.id, () => (ok.value = true))
</script>
<template><img v-if="ok" :src="`icons/${id}.webp`" alt="" loading="lazy" draggable="false" @error="ok = false" /><i v-else class="blank" /></template>
