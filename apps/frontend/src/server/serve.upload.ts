import { createReadStream, statSync, Stats } from 'fs';
import { resolve, sep } from 'path';
// @ts-ignore
import mime from 'mime';

const notFound = () => new Response('Not found', { status: 404 });

// Serves the files of UPLOAD_DIRECTORY when the storage provider is local
export const serveUpload = (request: Request, path: string) => {
  if (process.env.STORAGE_PROVIDER !== 'local') {
    return notFound();
  }

  const base = resolve(process.env.UPLOAD_DIRECTORY!);
  const filePath = resolve(base, path);
  // Confine reads to UPLOAD_DIRECTORY. resolve() collapses any `..` segments
  // (including URL-decoded ones), so this blocks every path-traversal variant.
  if (!filePath.startsWith(base + sep)) {
    return notFound();
  }

  let fileStats: Stats;
  try {
    fileStats = statSync(filePath);
  } catch {
    return notFound();
  }
  if (!fileStats.isFile()) {
    return notFound();
  }
  const contentType = mime.getType(filePath) || 'application/octet-stream';

  // Honor ranged requests: providers that push video in chunks (TikTok,
  // YouTube, LinkedIn, X) fetch byte windows with a Range header and reject
  // anything but a 206, so ignoring Range breaks their uploads.
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '');
  const start = range ? Number(range[1]) : 0;
  const end =
    range && range[2]
      ? Math.min(Number(range[2]), fileStats.size - 1)
      : fileStats.size - 1;

  if (range && (start >= fileStats.size || start > end)) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${fileStats.size}` },
    });
  }

  const headers = {
    'Content-Type': contentType,
    'Content-Length': (end - start + 1).toString(),
    'Last-Modified': fileStats.mtime.toUTCString(),
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Accept-Ranges': 'bytes',
    ...(range
      ? { 'Content-Range': `bytes ${start}-${end}/${fileStats.size}` }
      : {}),
  };

  if (request.method === 'HEAD') {
    return new Response(null, { status: range ? 206 : 200, headers });
  }

  const stream = createReadStream(filePath, range ? { start, end } : {});
  const iterator = stream[Symbol.asyncIterator]();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await iterator.next();
      if (done) {
        controller.close();
      } else {
        controller.enqueue(new Uint8Array(value));
      }
    },
    // the client went away (seeking a video, closed tab), free the file
    cancel() {
      stream.destroy();
    },
  });

  return new Response(body, {
    status: range ? 206 : 200,
    headers,
  });
};
