import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Use relative base path so the app works on both GitHub Pages (/dkb-moneybook/) and root domains (/)
export default defineConfig({
  base: './',
  plugins: [react()],
})
