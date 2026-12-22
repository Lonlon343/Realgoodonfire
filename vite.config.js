import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Schneidet Firebase in eine eigene Datei
          if (id.includes('node_modules/firebase')) {
            return 'firebase';
          }
          // Schneidet React in eine eigene Datei. Exact package names only:
          // react-reconciler and other React Three Fiber deps stay in the
          // lazily loaded 3D chunk.
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) {
            return 'vendor';
          }
        }
      }
    }
  }
})