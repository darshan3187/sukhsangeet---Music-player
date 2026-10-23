import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    headers: {
      'Cache-Control': 'public, max-age=31536000, immutable'
    }
  },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    chunkSizeWarningLimit: 400,
    esbuild: {
      drop: ['console', 'debugger']
    },
    modulePreload: {
      resolveDependencies(filename, deps) {
        return deps.filter((dep) => {
          return (
            !dep.includes('clerk') &&
            !dep.includes('player') &&
            !dep.includes('dnd') &&
            !dep.includes('axios') &&
            !dep.includes('gsap')
          );
        });
      }
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/react-router') || id.includes('node_modules/react-helmet-async/')) {
            return 'react-vendor'
          }
          if (id.includes('node_modules/@clerk/')) {
            return 'clerk-vendor'
          }
          if (id.includes('node_modules/@dnd-kit/')) {
            return 'dnd-vendor'
          }
          if (id.includes('node_modules/react-player/')) {
            return 'player-vendor'
          }
          if (id.includes('node_modules/gsap/')) {
            return 'gsap-vendor'
          }
          if (id.includes('node_modules/lucide-react/')) {
            return 'icons-vendor'
          }
          if (id.includes('node_modules/axios/')) {
            return 'axios-vendor'
          }
          return undefined
        }
      }
    }
  }
})
