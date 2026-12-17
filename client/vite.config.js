import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // macOS uses port 5000 for AirPlay, so the API defaults to 5050.
    // Lets the frontend call "/api/..." without CORS setup during development.
    proxy: { '/api': process.env.API_URL || 'http://localhost:5050' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: false,
  },
});
