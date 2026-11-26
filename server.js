import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { timingSafeEqual } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleEmailCheck, handleSubmission, maxBody } from './lib/submission.js';
import { createTrialStore } from './lib/trial-store.js';

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT ?? 3000);
const directory = process.env.ORBIT_DATA_DIR
  ? resolve(process.env.ORBIT_DATA_DIR)
  : fileURLToPath(new URL('./data/', import.meta.url));
const saveTrials = await createTrialStore(directory);

// Organizer download of the combined CSV: /download?key=<ORBIT_ADMIN_KEY>. Off unless the key is set.
const adminKey = process.env.ORBIT_ADMIN_KEY ?? '';
if (adminKey && adminKey.length < 16) throw new Error('ORBIT_ADMIN_KEY must be at least 16 characters');
const csvFile = join(directory, 'orbit-courier-trials.csv');
function keyMatches(given) {
  const a = Buffer.from(String(given ?? '')), b = Buffer.from(adminKey);
  return adminKey !== '' && a.length === b.length && timingSafeEqual(a, b);
}

async function getAsset(path) {
  if (path === '/' || path === '/index.html') {
    const bytes = await readFile(new URL('./public/index.html', import.meta.url));
    return { bytes, type: 'text/html; charset=utf-8' };
  }
  if (path === '/trial-csv.js') {
    const bytes = await readFile(new URL('./public/trial-csv.js', import.meta.url));
    return { bytes, type: 'text/javascript; charset=utf-8' };
  }
  return null;
}

async function readBody(request) {
  if (Number(request.headers['content-length']) > maxBody) {
    request.resume();
    return null;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBody) {
      request.resume();
      return null;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

const routes = new Map([
  ['/api/submit', handleSubmission],
  ['/api/check-email', handleEmailCheck]
]);

async function api(path, request) {
  const body = request.method === 'POST' ? await readBody(request) : undefined;
  if (body === null) return Response.json({ error: 'Submission too large' }, { status: 413 });
  const webRequest = new Request('http://localhost' + path, {
    method: request.method,
    headers: request.headers,
    body
  });
  return routes.get(path)(webRequest, saveTrials);
}

const server = createServer(async (request, response) => {
  try {
    const path = new URL(request.url, 'http://localhost').pathname;
    if (routes.has(path)) {
      const result = await api(path, request);
      response.writeHead(result.status, {
        ...Object.fromEntries(result.headers),
        'Cache-Control': 'no-store'
      });
      response.end(Buffer.from(await result.arrayBuffer()));
      return;
    }

    if (path === '/download') {
      const url = new URL(request.url, 'http://localhost');
      if (request.method !== 'GET' || !keyMatches(url.searchParams.get('key'))) {
        response.writeHead(404).end('Not found');
        return;
      }
      let bytes;
      try { bytes = await readFile(csvFile); } catch { bytes = Buffer.from(''); }
      response.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="orbit-courier-trials.csv"',
        'Cache-Control': 'no-store'
      });
      response.end(bytes);
      return;
    }

    const asset = await getAsset(path);
    if (!asset || !['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, {
      'Content-Type': asset.type,
      'Content-Length': asset.bytes.length,
      'X-Content-Type-Options': 'nosniff'
    });
    response.end(request.method === 'HEAD' ? undefined : asset.bytes);
  } catch (error) {
    console.error('Orbit Courier request failed:', error.name);
    if (response.headersSent) response.destroy();
    else response.writeHead(500).end('Unable to process the request');
  }
});

server.listen(port, host, () => {
  const actualPort = server.address().port;
  console.log('Orbit Courier running at http://' + (host === '0.0.0.0' ? '127.0.0.1' : host) + ':' + actualPort);
  if (host === '0.0.0.0') {
    // Addresses other devices on the same network can open.
    for (const nets of Object.values(networkInterfaces())) {
      for (const net of nets ?? []) {
        if (net.family === 'IPv4' && !net.internal) console.log('  Same Wi-Fi: http://' + net.address + ':' + actualPort);
      }
    }
  }
  console.log('Trial CSV directory:', directory);
});
