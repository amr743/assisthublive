import type { Config } from '@netlify/functions';
import { getStore } from '@netlify/blobs';

export default async (request: Request) => {
  const sessionId = new URL(request.url).searchParams.get('sessionId');
  if (!sessionId) return new Response('Missing sessionId', { status: 400 });

  const sessionsStore = getStore('monitor-sessions');
  const audioStore = getStore('monitor-audio');
  const status = await sessionsStore.getJSON<{ storagePath: string; mimeType: string }>(`audio-status/${sessionId}`);

  if (!status) return new Response('Session not found', { status: 404 });
  const blob = await audioStore.get(status.storagePath, { type: 'blob' });
  if (!blob) return new Response('Audio not found', { status: 404 });

  const size = blob.size;
  const range = request.headers.get('range');

  if (!range) {
    return new Response(blob.stream(), {
      headers: {
        'Content-Type': status.mimeType || 'audio/mpeg',
        'Content-Length': String(size),
        'Accept-Ranges': 'bytes',
      },
    });
  }

  const match = /bytes=(\d+)-(\d*)/.exec(range);
  if (!match) return new Response('Invalid range', { status: 416 });

  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : size - 1;
  const chunk = blob.slice(start, end + 1);

  return new Response(chunk.stream(), {
    status: 206,
    headers: {
      'Content-Type': status.mimeType || 'audio/mpeg',
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=3600',
    },
  });
};

export const config: Config = {
  path: '/.netlify/functions/monitor-audio-stream',
};
