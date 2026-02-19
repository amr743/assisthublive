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

  let body: { sessionId?: string } = {};
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const sessionId = body.sessionId;
  if (!sessionId) {
    return Response.json({ error: 'Missing sessionId' }, { status: 400 });
  }

  const store = getMonitorStore(context);
  const statusKey = `monitor/status/${sessionId}.json`;
  const status = await store.get(statusKey, { type: 'json' });

  if (!status) {
    return Response.json({ error: 'Status not found' }, { status: 404 });
  }

  const historyKey = `audit/history/${sessionId}.json`;
  await store.setJSON(historyKey, {
    ...(status as Record<string, unknown>),
    sessionId,
    closedAt: new Date().toISOString(),
  });

  return Response.json({ ok: true });
};

export const config: Config = {
  path: '/api/monitor/close',
};
