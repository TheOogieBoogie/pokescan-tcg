import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function makeBuildVersion(): string {
  if (process.env.VITE_APP_VERSION && process.env.VITE_APP_VERSION.trim()) {
    return process.env.VITE_APP_VERSION.trim();
  }
  const pkgPath = path.resolve(__dirname, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as { version?: string };
  const base = pkg.version || '1.0.0';
  const now = new Date();
  const stamp = [
    now.getUTCFullYear(),
    String(now.getUTCMonth() + 1).padStart(2, '0'),
    String(now.getUTCDate()).padStart(2, '0'),
    String(now.getUTCHours()).padStart(2, '0'),
    String(now.getUTCMinutes()).padStart(2, '0'),
    String(now.getUTCSeconds()).padStart(2, '0'),
  ].join('');
  return `${base}-${stamp}`;
}

function pwaVersionPlugin(buildVersion: string): Plugin {
  const builtAt = new Date().toISOString();
  let outDir = path.resolve(__dirname, 'dist');

  return {
    name: 'pokescan-pwa-version',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.end(JSON.stringify({ version: buildVersion, builtAt }));
      });
    },
    closeBundle() {
      if (!fs.existsSync(outDir)) return;

      const versionPath = path.join(outDir, 'version.json');
      fs.writeFileSync(
        versionPath,
        JSON.stringify({ version: buildVersion, builtAt }, null, 2),
        'utf-8'
      );

      const swPath = path.join(outDir, 'sw.js');
      if (fs.existsSync(swPath)) {
        const swContent = fs.readFileSync(swPath, 'utf-8');
        const stamped = swContent.replaceAll('__BUILD_VERSION__', buildVersion);
        fs.writeFileSync(swPath, stamped, 'utf-8');
      }
    },
  };
}

const buildVersion = makeBuildVersion();

export default defineConfig({
  plugins: [react(), tailwindcss(), pwaVersionPlugin(buildVersion)],
  define: {
    __APP_VERSION__: JSON.stringify(buildVersion),
  },
  build: {
    sourcemap: false,
    target: 'es2020',
  },
});
