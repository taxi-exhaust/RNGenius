import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: '0.0.0.0', allowedHosts: ['terminal.local'] },
  build: {
    target: 'es2022',
    // Keep the frequently refreshed fallback data separate from application code.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'market-snapshot', test: /[\\/]data[\\/]snapshot\.json/ },
            { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
})
