import type { Config } from '@netlify/functions';
import { getStore } from '@netlify/blobs';
import { parseBuffer } from 'music-metadata';

interface SessionRecord {
  sessionId: string;
  fileName: string;
  mimeType: string;
  storagePath: string;
  createdAt: string;
  status: 'processing' | 'ready' | 'failed';
  duration?: number;
  playableUrl?: string;
  error?: string;
}

export default async (request: Request) => {
  const sessionId = new URL(request.url).searchParams.get('sessionId');
  if (!sessionId) return new Response('Missing sessionId', { status: 400 });

  const audioStore = getStore('monitor-audio');
  const sessionsStore = getStore('monitor-sessions');

  const record = await sessionsStore.getJSON<SessionRecord>(`audio-status/${sessionId}`);
  if (!record) return new Response('Session not found', { status: 404 });

  try {
    const blob = await audioStore.get(record.storagePath, { type: 'blob' });
    if (!blob) throw new Error('Audio blob not found');

    const buffer = Buffer.from(await blob.arrayBuffer());
    const metadata = await parseBuffer(buffer, { mimeType: record.mimeType });

    const updated: SessionRecord = {
      ...record,
      status: 'ready',
      duration: Number(metadata.format.duration || 0),
      playableUrl: `/.netlify/functions/monitor-audio-stream?sessionId=${sessionId}`,
    };

    await sessionsStore.setJSON(`audio-status/${sessionId}`, updated);
    return new Response('ok');
  } catch (error) {
    await sessionsStore.setJSON(`audio-status/${sessionId}`, {
      ...record,
      status: 'failed',
      error: error instanceof Error ? error.message : 'Audio analysis failed',
    });
    return new Response('failed', { status: 500 });
  }
};

export const config: Config = {
  type: 'experimental-background',
  path: '/.netlify/functions/monitor-audio-analyze-background',
};
