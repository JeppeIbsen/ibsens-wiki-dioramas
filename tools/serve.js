// @ts-check
/**
 * Zero-dependency static file server for local development.
 * Usage: node tools/serve.js [port]   (default 8080, listens on 127.0.0.1 only)
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Repository root: the only folder the server reads from. */
export const REPO_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

/** @type {Readonly<Record<string, string>>} */
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

/**
 * Maps a request URL to an absolute file path inside root.
 * @param {string} root absolute folder the server may read
 * @param {string} requestUrl raw request URL, e.g. "/src/main.js?v=2"
 * @returns {string | null} the file path, or null if it is malformed or escapes root
 */
export function resolveSafePath(root, requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0') || pathname.includes('\\')) return null;
  const full = resolve(root, '.' + pathname);
  const inside = full === root || full.startsWith(root + sep);
  return inside ? full : null;
}

/**
 * Looks up the Content-Type for a file path.
 * @param {string} path
 * @returns {string}
 */
export function lookupMimeType(path) {
  return MIME_TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream';
}

/**
 * Finds the file to send for a path: the file itself, or index.html in a folder.
 * @param {string} path
 * @returns {Promise<string | null>}
 */
async function findServedFile(path) {
  try {
    const info = await stat(path);
    if (info.isFile()) return path;
    if (info.isDirectory()) return findServedFile(join(path, 'index.html'));
  } catch {
    // missing file: fall through
  }
  return null;
}

/**
 * Sends a plain-text error response.
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {string} message
 */
function sendError(res, status, message) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(message);
}

/**
 * Answers one GET or HEAD request from the files under REPO_ROOT.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
async function handleRequest(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendError(res, 405, 'Method not allowed');
  const path = resolveSafePath(REPO_ROOT, req.url ?? '/');
  if (!path) return sendError(res, 403, 'Forbidden');
  const file = await findServedFile(path);
  if (!file) return sendError(res, 404, 'Not found');
  const body = await readFile(file);
  res.writeHead(200, {
    'Content-Type': lookupMimeType(file),
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}

/**
 * Starts the server on 127.0.0.1.
 * @param {number} port
 */
function startServer(port) {
  const server = createServer((req, res) => {
    handleRequest(req, res).catch((err) => sendError(res, 500, String(err)));
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Serving ${REPO_ROOT} at http://localhost:${port}`);
  });
}

if (import.meta.main) startServer(Number(process.argv[2] ?? 8080));
