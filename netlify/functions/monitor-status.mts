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
  const url = new URL(req.url);
  const sessionId = url.searchParams.get('sessionId');
  if (!sessionId) {
    return Response.json({ error: 'Missing sessionId' }, { status: 400 });
  }

  const store = getMonitorStore(context);
  const statusKey = `monitor/status/${sessionId}.json`;
  const status = await store.get(statusKey, { type: 'json' });

  if (!status) {
    return Response.json({ error: 'Status not found' }, { status: 404 });
  }

  const payload: any = { ...(status as Record<string, unknown>) };
  if (payload.status === 'ready') {
    payload.audioUrl = `/api/monitor/audio?sessionId=${sessionId}`;
  }

  return Response.json(payload);
};

export const config: Config = {
  path: '/api/monitor/status',
};
