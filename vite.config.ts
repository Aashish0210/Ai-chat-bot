import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  const isWidget = process.env.VITE_BUILD_WIDGET === 'true';

  return {
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(process.env.GEMINI_API_KEY || process.env.API_KEY || env.GEMINI_API_KEY || env.API_KEY || ''),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      lib: isWidget ? {
        entry: path.resolve(__dirname, 'src/widget-entry.tsx'),
        name: 'TDNIAgent',
        fileName: (format) => `tdni-agent.${format}.js`,
        formats: ['iife'], // IIFE is best for single-script integration
      } : undefined,
      outDir: isWidget ? 'dist/widget' : 'dist',
      emptyOutDir: true,
      minify: 'terser',
      terserOptions: {
        compress: {
          drop_console: false,
        },
      },
      cssCodeSplit: false, // Bundle CSS with JS
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
