import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const root = resolve(projectRoot, 'dist', 'car-rental-angular', 'browser');
const port = Number(process.env['PORT'] ?? 4200);
const apiHost = process.env['API_HOST'] ?? '127.0.0.1';
const apiPort = Number(process.env['API_PORT'] ?? 5133);

if (!existsSync(join(root, 'index.html'))) {
  console.error(`[serve] Missing production build at ${root}`);
  console.error('[serve] Run: npm run build');
  process.exit(1);
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const server = createServer((request, response) => {
  const requestUrl = request.url ?? '/';
  const pathname = new URL(requestUrl, 'http://localhost').pathname;

  if (pathname === '/Cars' || pathname.startsWith('/Cars/') || pathname === '/Pricing') {
    proxyToApi(request, response, pathname);
    return;
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }

  const candidate = resolve(root, normalize(decodedPath).replace(/^([/\\])+/, ''));
  if (!candidate.startsWith(root)) {
    response.writeHead(403).end('Forbidden');
    return;
  }

  let filePath = candidate;
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    const hasExtension = extname(decodedPath) !== '';
    filePath = hasExtension ? '' : join(root, 'index.html');
  }

  if (filePath === '') {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }

  const extension = extname(filePath).toLowerCase();
  response.writeHead(200, {
    'Content-Type': mimeTypes[extension] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
  });

  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  createReadStream(filePath).pipe(response);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`[serve] CarRental.Angular available at http://127.0.0.1:${port}/`);
  console.log(`[serve] Proxying /Cars and /Pricing to http://${apiHost}:${apiPort}`);
  console.log('[serve] SPA fallback serves index.html for client-side routes.');
});

server.on('error', (error) => {
  console.error(`[serve] Could not start the server: ${error.message}`);
  process.exit(1);
});

function proxyToApi(request, response, pathname) {
  const proxyRequest = httpRequest(
    {
      host: apiHost,
      port: apiPort,
      method: request.method,
      path: request.url,
      headers: {
        ...request.headers,
        host: `${apiHost}:${apiPort}`,
      },
    },
    (proxyResponse) => {
      response.writeHead(proxyResponse.statusCode ?? 502, proxyResponse.headers);
      proxyResponse.pipe(response);
    },
  );

  proxyRequest.on('error', (error) => {
    console.error(
      `[proxy] ${request.method} ${pathname} -> ${apiHost}:${apiPort} failed: ${error.code ?? error.message}`,
    );
    if (!response.headersSent) {
      response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    response.end('CarRental API is unavailable.');
  });

  request.pipe(proxyRequest);
}
