// Test helpers: a throwaway copy of this site (the real scripts and templates, its own content),
// and a stand-in for Claude's API that streams replies the way the real one does.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SKIP = new Set(['node_modules', 'dist', '.git', 'content', 'knowledge']);

/** A copy of the repo in a temp folder with `files` (path -> text) as its content; node_modules is linked, not copied. */
export function makeSite(files, { config = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'twinstack-i18n-'));
  for (const entry of fs.readdirSync(REPO)) {
    if (SKIP.has(entry)) continue;
    fs.cpSync(path.join(REPO, entry), path.join(dir, entry), { recursive: true });
  }
  fs.symlinkSync(path.join(REPO, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
  fs.cpSync(path.join(REPO, 'content/data'), path.join(dir, 'content/data'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'knowledge'));
  const site = JSON.parse(fs.readFileSync(path.join(REPO, 'site.config.json'), 'utf8'));
  write(dir, 'site.config.json', JSON.stringify({ ...site, url: 'https://example.com', ...config }, null, 2));
  for (const [file, text] of Object.entries(files)) write(dir, file, text);
  return dir;
}

export function write(dir, file, text) {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
}

export const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');

/** Runs one of the site's scripts in `dir`; returns { status, out }. */
export function run(dir, script, args = [], env = {}) {
  const result = spawnSync(process.execPath, [path.join(dir, 'scripts', script), ...args], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production', BASE_PATH: '', SITE_URL: '', ...env },
    timeout: 120_000,
  });
  return { status: result.status, out: `${result.stdout}\n${result.stderr}` };
}

/** run(), without blocking this process: needed while fakeClaude (in this process) must answer it. */
export function runAsync(dir, script, args = [], env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(dir, 'scripts', script), ...args], {
      cwd: dir,
      env: { ...process.env, NODE_ENV: 'production', BASE_PATH: '', SITE_URL: '', ...env },
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    const timer = setTimeout(() => child.kill(), 120_000);
    child.on('close', (status) => {
      clearTimeout(timer);
      resolve({ status, out });
    });
  });
}

export function removeSite(dir) {
  // The link first, so removing the folder never reaches the real node_modules.
  const link = path.join(dir, 'node_modules');
  try {
    fs.unlinkSync(link);
  } catch {
    fs.rmdirSync(link);
  }
  fs.rmSync(dir, { recursive: true, force: true });
}

/**
 * A stand-in for the Messages API on a loopback port. `reply(body, n)` gives the text for the n-th
 * request (0-based); every request's body is kept in `requests`.
 */
export async function fakeClaude(reply) {
  const requests = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const body = JSON.parse(raw);
      requests.push(body);
      const text = reply(body, requests.length - 1);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const send = (event) => res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      send({ type: 'message_start', message: { usage: { input_tokens: 10, output_tokens: 0 } } });
      send({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
      send({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
      send({ type: 'content_block_stop', index: 0 });
      send({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 10 } });
      send({ type: 'message_stop' });
      res.end();
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, requests, close: () => new Promise((resolve) => server.close(resolve)) };
}

/** The file Claude was asked to translate, from a request body. */
export const askedFile = (body) => body.messages[0].content.replace(/^[^\n]*\n\n/, '');
