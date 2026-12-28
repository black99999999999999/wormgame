import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const staticPages = new Set([
  'about', 'how-to-play', 'pricing', 'privacy', 'terms', 'refund', 'contact',
  'ar', 'tr', 'fr', 'es', 'pt', 'ru', 'de', 'id',
]);

/** Serve the copied public content pages at clean, extensionless URLs. */
function cleanContentRoutes(): Plugin {
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void) => {
    const raw = req.url || '/';
    const q = raw.indexOf('?');
    const pathname = q >= 0 ? raw.slice(0, q) : raw;
    const query = q >= 0 ? raw.slice(q) : '';
    const name = pathname.replace(/^\/+|\/+$/g, '');
    if (staticPages.has(name) && !/\.[a-z0-9]+$/i.test(name)) {
      req.url = `/${name}.html${query}`;
    }
    next();
  };
  return {
    name: 'clean-content-routes',
    configureServer(server) { server.middlewares.use(rewrite); },
    configurePreviewServer(server) { server.middlewares.use(rewrite); },
  };
}

export default defineConfig({
  plugins: [react(), cleanContentRoutes()],
  server: { host: '127.0.0.1', port: 4173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: { outDir: 'dist', sourcemap: false },
});
