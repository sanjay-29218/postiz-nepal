import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { serveUpload } from '@gitroom/frontend/server/serve.upload';

const root = mkdtempSync(join(tmpdir(), 'postiz-uploads-'));
const uploads = join(root, 'uploads');

const get = (path: string, headers: Record<string, string> = {}, method = 'GET') =>
  serveUpload(new Request(`http://localhost/uploads/${path}`, { headers, method }), path);

describe('serveUpload', () => {
  beforeAll(() => {
    mkdirSync(join(uploads, '2026', '11'), { recursive: true });
    writeFileSync(join(uploads, '2026', '11', 'file.txt'), '0123456789abcdefghij');
    writeFileSync(join(uploads, 'empty.png'), '');
    writeFileSync(join(root, 'secret.txt'), 'secret');
  });
  beforeEach(() => {
    process.env.STORAGE_PROVIDER = 'local';
    process.env.UPLOAD_DIRECTORY = uploads;
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('serves a file with its headers', async () => {
    const response = await get('2026/11/file.txt');
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/plain');
    expect(response.headers.get('Content-Length')).toBe('20');
    expect(response.headers.get('Accept-Ranges')).toBe('bytes');
    expect(response.headers.get('Cache-Control')).toBe(
      'public, max-age=31536000, immutable'
    );
    expect(response.headers.get('Last-Modified')).toBeTruthy();
    expect(await response.text()).toBe('0123456789abcdefghij');
  });

  it('serves a byte range', async () => {
    const response = await get('2026/11/file.txt', { range: 'bytes=0-3' });
    expect(response.status).toBe(206);
    expect(response.headers.get('Content-Range')).toBe('bytes 0-3/20');
    expect(response.headers.get('Content-Length')).toBe('4');
    expect(await response.text()).toBe('0123');
  });

  it('serves an open ended range and clamps the end', async () => {
    expect(await (await get('2026/11/file.txt', { range: 'bytes=15-' })).text()).toBe('fghij');
    const clamped = await get('2026/11/file.txt', { range: 'bytes=18-999' });
    expect(clamped.headers.get('Content-Range')).toBe('bytes 18-19/20');
    expect(await clamped.text()).toBe('ij');
  });

  it('refuses a range outside the file', async () => {
    const response = await get('2026/11/file.txt', { range: 'bytes=99999-' });
    expect(response.status).toBe(416);
    expect(response.headers.get('Content-Range')).toBe('bytes */20');
    const reversed = await get('2026/11/file.txt', { range: 'bytes=5-2' });
    expect(reversed.status).toBe(416);
  });

  it('handles an empty file', async () => {
    const response = await get('empty.png');
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Length')).toBe('0');
    expect(await response.text()).toBe('');
    const ranged = await get('empty.png', { range: 'bytes=0-' });
    expect(ranged.status).toBe(416);
    expect(ranged.headers.get('Content-Range')).toBe('bytes */0');
  });

  it('answers HEAD without a body', async () => {
    const response = await get('2026/11/file.txt', {}, 'HEAD');
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Length')).toBe('20');
    expect(response.body).toBeNull();
  });

  it.each(['missing.txt', '2026', '', '../secret.txt', '2026/../../secret.txt'])(
    'returns 404 for %s',
    async (path) => {
      expect((await get(path)).status).toBe(404);
    }
  );

  it('returns 404 when the files are not stored locally', async () => {
    process.env.STORAGE_PROVIDER = 'cloudflare';
    expect((await get('2026/11/file.txt')).status).toBe(404);
  });

  it('can be cancelled half way', async () => {
    const response = await get('2026/11/file.txt');
    const reader = response.body!.getReader();
    await reader.read();
    await expect(reader.cancel()).resolves.toBeUndefined();
  });
});
