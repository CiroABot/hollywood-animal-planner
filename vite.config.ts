import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { handle } from './host/api.mjs'

export default defineConfig({
  base: './',
  plugins: [vue(), { name: 'game-host', configureServer: s => void s.middlewares.use((req, res, next) => handle(req, res) || next()) }],
  build: { target: 'es2022', modulePreload: false },
})
