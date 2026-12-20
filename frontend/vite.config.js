import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Set VITE_BASE_PATH=/GuideWiseAI/ for GitHub Pages project sites; defaults to '/' everywhere else.
  base: process.env.VITE_BASE_PATH || '/',
});
