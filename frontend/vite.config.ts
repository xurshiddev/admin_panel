import react from '@vitejs/plugin-react-swc';
import { defineConfig } from 'vite';
import mkcert from 'vite-plugin-mkcert';
import tsconfigPaths from 'vite-tsconfig-paths';

// https://vitejs.dev/config/
export default defineConfig({
  // Serve at root when hosted by FastAPI StaticFiles
  base: '/',
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern',
      },
    },
  },
  plugins: [
    // Allows using React dev server along with building a React application with Vite.
    // https://npmjs.com/package/@vitejs/plugin-react-swc
    react(),
    // Allows using the compilerOptions.paths property in tsconfig.json.
    // https://www.npmjs.com/package/vite-tsconfig-paths
    tsconfigPaths(),
    // Creates a custom SSL certificate valid for the local machine.
    // Using this plugin requires admin rights on the first dev-mode launch.
    // https://www.npmjs.com/package/vite-plugin-mkcert
    process.env.HTTPS && mkcert(),
  ],
  build: {
    // Telegram WebView compatibility (prevents blank page on older clients).
    target: 'es2019',
    minify: 'terser',
    rollupOptions: {
      output: {
        // Split bundles aggressively to avoid large single-file transfers over unstable tunnels.
        manualChunks: (id) => {
          const normalized = id.replace(/\\/g, '/');
          if (!normalized.includes('/node_modules/')) return undefined;

          if (normalized.includes('/node_modules/@mui/material/')) {
            const segment = normalized.split('/node_modules/@mui/material/')[1]?.split('/')[0] || 'material';
            return `mui-material-${segment}`;
          }
          if (normalized.includes('/node_modules/@mui/system/')) return 'mui-system';
          if (normalized.includes('/node_modules/@emotion/')) return 'emotion';
          if (normalized.includes('/node_modules/react-router-dom/')) return 'router';
          if (normalized.includes('/node_modules/react-dom/')) return 'react-dom';
          if (normalized.includes('/node_modules/react/')) return 'react';
          if (normalized.includes('/node_modules/@tma.js/')) return 'telegram-sdk';
          return 'vendor';
        },
        // Use stable file names to avoid stale hashed bundle issues in Telegram WebView cache.
        entryFileNames: 'assets/index.js',
        chunkFileNames: 'assets/chunk-[name].js',
        assetFileNames: (assetInfo) => {
          const name = assetInfo.name ?? '';
          if (name.endsWith('.css')) return 'assets/style.css';
          return 'assets/[name][extname]';
        },
      },
    },
  },
  publicDir: './public',
  server: {
    // Exposes your dev server and makes it accessible for the devices in the same network.
    host: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8080",
        changeOrigin: true,
      },
    },
  },
});
