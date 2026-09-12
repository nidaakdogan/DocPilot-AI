import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    watch: {
      ignored: [
        '**/data/**',
        '**/seed/**',
        '**/backend/**',
        '**/_zip_inspect/**',
        '**/*.docx',
        '**/*.db',
      ],
    },
  },
})
