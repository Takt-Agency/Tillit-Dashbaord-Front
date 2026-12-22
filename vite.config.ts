import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // .env.local, without the VITE_ prefix: the password stays in this process, never in the browser
  const env = loadEnv(mode, '.', 'WAITLIST_');
  const live = Boolean(env.WAITLIST_URL && env.WAITLIST_PASSWORD);

  return {
    plugins: [react()],
    // "@/…" points at src/ (same alias as tsconfig.json)
    resolve: { alias: { '@': '/src' } },
    // the real waiting list only exists behind the development proxy below
    define: { __WAITLIST_LIVE__: JSON.stringify(live && mode === 'development') },
    server: {
      port: 5180,
      // other websites must not read what this server answers
      cors: false,
      proxy: {
        // once Dashboard-Back runs, the API calls go through here (see src/services/core.ts)
        '/api': 'http://localhost:4000',
        ...(live && {
          '/waitlist-api': {
            target: env.WAITLIST_URL,
            changeOrigin: true,
            auth: `${env.WAITLIST_USER || 'admin'}:${env.WAITLIST_PASSWORD}`,
            rewrite: (path: string) => path.replace(/^\/waitlist-api/, '/api/admin'),
          },
        }),
      },
    },
  };
});
