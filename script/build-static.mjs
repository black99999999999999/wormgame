import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const assetDir = path.join(dist, 'assets');

async function findEsbuild() {
  if (process.env.ESBUILD_BINARY) return process.env.ESBUILD_BINARY;
  const pnpmDir = path.join(root, 'node_modules', '.pnpm');
  const dirs = await fs.readdir(pnpmDir).catch(() => []);
  const platform = process.platform;
  const arch = process.arch;
  const key = `${platform}-${arch}`;
  const pkg = dirs.find((d) => d.startsWith(`@esbuild+${key}@`));
  if (pkg) {
    const base = path.join(pnpmDir, pkg, 'node_modules', '@esbuild', key);
    const candidates = platform === 'win32' ? ['esbuild.exe'] : ['bin/esbuild', 'esbuild'];
    for (const c of candidates) {
      const p = path.join(base, c);
      try { await fs.access(p); return p; } catch { /* next candidate */ }
    }
  }
  const fallback = path.join(root, 'node_modules', 'esbuild', 'bin', 'esbuild');
  try { await fs.access(fallback); return fallback; } catch { /* ignore */ }
  throw new Error(`Could not locate the esbuild binary for ${platform}/${arch}. Run "npm rebuild esbuild" or set ESBUILD_BINARY.`);
}

await fs.rm(dist, { recursive: true, force: true });
await fs.mkdir(assetDir, { recursive: true });

const binary = await findEsbuild();
const result = spawnSync(binary, [
  'src/main.tsx',
  '--bundle',
  '--format=esm',
  '--target=es2020',
  '--jsx=automatic',
  '--minify',
  '--outdir=dist/assets',
  '--entry-names=main',
  '--asset-names=[name]-[hash]',
  '--external:/fonts/*',
  '--loader:.woff2=file',
  '--loader:.webp=file',
  '--loader:.png=file',
  '--define:process.env.NODE_ENV="production"',
  '--log-level=info',
], { cwd: root, stdio: 'inherit' });
if (result.status !== 0) process.exit(result.status ?? 1);

// Copy the public pages and assets (original checked-in pages, logos, fonts, screenshots, art).
const publicDir = path.join(root, 'public');
await fs.cp(publicDir, dist, { recursive: true });

// Write the app shell with the bundled entry and stylesheet.
let html = await fs.readFile(path.join(root, 'index.html'), 'utf8');
html = html.replace('<script type="module" src="/src/main.tsx"></script>', '<link rel="stylesheet" href="/assets/main.css">\n<script type="module" src="/assets/main.js"></script>');
await fs.writeFile(path.join(dist, 'index.html'), html, 'utf8');
console.log('Static build complete → dist/');
