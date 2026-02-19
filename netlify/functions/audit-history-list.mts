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

export default async (_req: Request, context: Context) => {
  const store = getMonitorStore(context);
  const list = await store.list({ prefix: 'audit/history/' });
  const items = await Promise.all(
    list.blobs.map(async (blob: { key: string }) => {
      const data = await store.get(blob.key, { type: 'json' });
      return data as Record<string, unknown> | null;
    })
  );

  const history = items
    .filter(Boolean)
    .map((entry) => ({
      ...(entry as Record<string, unknown>),
    }));

  history.sort((a: any, b: any) => {
    const aTime = new Date((a.closedAt || a.readyAt || a.createdAt) as string).getTime();
    const bTime = new Date((b.closedAt || b.readyAt || b.createdAt) as string).getTime();
    return bTime - aTime;
  });

  return Response.json({ history });
};

export const config: Config = {
  path: '/api/audit/history/list',
};
