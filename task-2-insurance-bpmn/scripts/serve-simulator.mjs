#!/usr/bin/env node
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const defaultRoot = resolve(repoRoot, 'dist/simulator');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.bpmn': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8'
};

export function startSimulatorServer({ rootDir = defaultRoot, port = 4173, host = '127.0.0.1' } = {}) {
  const absRoot = resolve(rootDir);
  const normalizedRoot = resolve(absRoot);
  if (!existsSync(absRoot)) {
    throw new Error(`Simulator build directory not found: ${absRoot}. Run "npm run build:simulator" first.`);
  }

  const server = createServer((req, res) => {
    const notFound = () => {
      res.writeHead(404, {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff'
      });
      res.end('Not found');
    };

    let rawPath;
    try {
      rawPath = decodeURIComponent((req.url || '/').split('?')[0]);
    } catch {
      notFound();
      return;
    }
    if (rawPath.includes('\0')) {
      notFound();
      return;
    }
    const relPath = rawPath === '/' ? 'index.html' : rawPath.replace(/^\/+/, '');
    const safeRel = normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const filePath = resolve(join(normalizedRoot, safeRel));
    const inRoot = filePath === normalizedRoot || filePath.startsWith(normalizedRoot + sep);

    if (!inRoot || !existsSync(filePath) || statSync(filePath).isDirectory()) {
      notFound();
      return;
    }

    const ext = extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    createReadStream(filePath).pipe(res);
  });

  return new Promise((resolvePromise, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const addr = server.address();
      resolvePromise({
        server,
        port: addr.port,
        url: `http://${host}:${addr.port}`
      });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4173);
  startSimulatorServer({ port })
    .then(({ url }) => {
      console.log(`BPMN Simulator server listening at ${url}`);
    })
    .catch((err) => {
      console.error(err.message || err);
      process.exit(1);
    });
}
