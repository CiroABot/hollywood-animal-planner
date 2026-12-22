<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import Board from './components/Board.vue'
import Picker from './components/Picker.vue'
import Plan from './components/Plan.vue'
import Results from './components/Results.vue'
import Sheet from './components/Sheet.vue'
import { career, follow, game, openSave, saves, sync, ui, words } from './state'

let timer = 0
onMounted(() => { void sync(); timer = window.setInterval(() => document.hidden || void sync(), 3000); window.addEventListener('focus', sync) })
onBeforeUnmount(() => { clearInterval(timer); window.removeEventListener('focus', sync) })
const date = computed(() => career.value?.date.toLocaleDateString(ui.language === 'PTB' ? 'pt-BR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }))
function pick(e: Event) { const f = (e.target as HTMLInputElement).files?.[0]; if (f) void openSave(f); (e.target as HTMLInputElement).value = '' }
function drop(e: DragEvent) { const f = e.dataTransfer?.files[0]; if (f) void openSave(f) }
</script>

<template>
  <div class="page" @dragover.prevent @drop.prevent="drop">
    <header>
      <h1>{{ career?.studio || 'Hollywood Animal' }}</h1>
      <span v-if="date" class="date">{{ date }}</span>
      <nav v-if="game" class="views">
        <button :class="{ on: ui.view === 'script' }" @click="ui.view = 'script'">{{ words.game('STAGE_SCRIPT') }}</button>
        <button :class="{ on: ui.view === 'board' }" @click="ui.view = 'board'">{{ words.own('board') }}</button>
        <button :class="{ on: ui.view === 'plan' }" @click="ui.view = 'plan'">{{ words.own('plan') }}</button>
      </nav>
      <span class="space" />
      <span v-if="ui.error === 'badSave'" class="bad">{{ words.own('badSave') }}</span>
      <select v-if="ui.live && saves.length" :value="ui.current" @change="follow(($event.target as HTMLSelectElement).value)">
        <option v-for="s in saves" :key="s.id" :value="s.id">{{ s.name }}</option>
      </select>
      <label v-else-if="game && !ui.live" class="button">{{ words.game('BUTTON_LOAD_SAVE') }}<input type="file" accept=".json" hidden @change="pick" /></label>
    </header>
    <Board v-if="game && ui.view === 'board'" />
    <Plan v-else-if="game && ui.view === 'plan'" />
    <main v-else-if="game">
      <Picker />
      <section class="side"><Sheet /><Results /></section>
    </main>
    <div v-else-if="!ui.loading" class="empty"><p>{{ words.own('noData') }}</p><button @click="sync">{{ words.own('retry') }}</button></div>
  </div>
</template>
