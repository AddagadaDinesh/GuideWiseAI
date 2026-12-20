import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Root path '/' for Cloudflare Pages, local development, and future cloud hosting.
  base: process.env.VITE_BASE_PATH || '/',
});
