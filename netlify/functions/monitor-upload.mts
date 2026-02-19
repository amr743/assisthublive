import type { Config, Context } from '@netlify/functions';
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
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const contentType = req.headers.get('content-type') || '';
  if (!contentType.startsWith('audio/') && contentType !== 'application/octet-stream') {
    return Response.json({ error: 'Unsupported content type' }, { status: 400 });
  }

  const arrayBuffer = await req.arrayBuffer();
  if (!arrayBuffer || arrayBuffer.byteLength === 0) {
    return Response.json({ error: 'Empty audio body' }, { status: 400 });
  }

  const sessionId = crypto.randomUUID();
  const store = getMonitorStore(context);
  const audioKey = `monitor/audio/${sessionId}.mp3`;
  const statusKey = `monitor/status/${sessionId}.json`;

  await store.set(audioKey, arrayBuffer, { metadata: { contentType: 'audio/mpeg' } });
  await store.setJSON(statusKey, {
    sessionId,
    status: 'processing',
    createdAt: new Date().toISOString(),
  });

  const origin = new URL(req.url).origin;
  const analyzeUrl = `${origin}/api/monitor/analyze?sessionId=${sessionId}`;
  context.waitUntil(fetch(analyzeUrl, { method: 'GET' }).catch(() => undefined));

  return Response.json({ sessionId });
};

export const config: Config = {
  path: '/api/monitor/upload',
};
