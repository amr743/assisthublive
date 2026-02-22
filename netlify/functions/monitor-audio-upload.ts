import type { Config, Context } from '@netlify/functions';
import { getStore } from '@netlify/blobs';

const MAX_SIZE = 50 * 1024 * 1024;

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

const json = (statusCode: number, body: unknown) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export default async (request: Request, context: Context) => {
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' });

  const formData = await request.formData();
  const file = formData.get('audio');

  if (!(file instanceof File)) {
    return json(400, { error: 'Missing audio file' });
  }

  if (file.size > MAX_SIZE) {
    return json(400, { error: 'Maximum file size is 50MB' });
  }

  const allowedTypes = ['audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/webm', 'audio/x-m4a'];
  if (!allowedTypes.includes(file.type)) {
    return json(400, { error: 'Unsupported audio type' });
  }

  const sessionId = crypto.randomUUID();
  const blobStore = getStore('monitor-audio');
  const sessionsStore = getStore('monitor-sessions');

  const storagePath = `audio/${sessionId}`;
  await blobStore.set(storagePath, file.stream(), { metadata: { mimeType: file.type, fileName: file.name } });

  const record: SessionRecord = {
    sessionId,
    fileName: file.name,
    mimeType: file.type,
    storagePath,
    createdAt: new Date().toISOString(),
    status: 'processing',
  };

  await sessionsStore.setJSON(`audio-status/${sessionId}`, record);

  const baseUrl = process.env.URL || new URL(request.url).origin;
  const backgroundUrl = `${baseUrl}/.netlify/functions/monitor-audio-analyze-background?sessionId=${sessionId}`;
  context.waitUntil(fetch(backgroundUrl, { method: 'POST' }));

  return json(200, { sessionId, status: 'processing', fileName: file.name });
};

export const config: Config = {
  path: '/.netlify/functions/monitor-audio-upload',
};
