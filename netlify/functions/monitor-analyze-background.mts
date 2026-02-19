import type { Config, Context } from '@netlify/functions';
import { parseBuffer } from 'music-metadata';
const getMonitorStore = (context: Context) => {
  const blobs = (context as any).blobs;
  if (!blobs) {
    throw new Error('Blobs not available in this environment');
  }
  if (typeof blobs.getStore === 'function') {
    return blobs.getStore('monitor');
  }
  if (typeof blobs.openStore === 'function') {
    return blobs.openStore('monitor');
  }
  return blobs;
};

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const sessionId = url.searchParams.get('sessionId');
  if (!sessionId) {
    return Response.json({ error: 'Missing sessionId' }, { status: 400 });
  }

  const store = getMonitorStore(context);
  const audioKey = `monitor/audio/${sessionId}.mp3`;
  const statusKey = `monitor/status/${sessionId}.json`;

  const audioBuffer = await store.get(audioKey, { type: 'arrayBuffer' });
  if (!audioBuffer) {
    await store.setJSON(statusKey, {
      sessionId,
      status: 'error',
      error: 'Audio not found',
      errorAt: new Date().toISOString(),
    });
    return;
  }

  try {
    const metadata = await parseBuffer(Buffer.from(audioBuffer as ArrayBuffer), 'audio/mpeg');
    const durationSeconds = metadata.format.duration ? Math.round(metadata.format.duration) : 0;
    const existingStatus = await store.get(statusKey, { type: 'json' });

    await store.setJSON(statusKey, {
      sessionId,
      status: 'ready',
      durationSeconds,
      createdAt: (existingStatus as any)?.createdAt,
      readyAt: new Date().toISOString(),
    });
  } catch (error: any) {
    await store.setJSON(statusKey, {
      sessionId,
      status: 'error',
      error: error?.message || 'Failed to analyze audio',
      errorAt: new Date().toISOString(),
    });
  }
};

export const config: Config = {
  path: '/api/monitor/analyze',
};
