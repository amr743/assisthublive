import type { Config } from '@netlify/functions';
import { getStore } from '@netlify/blobs';

export default async () => {
  const historyStore = getStore('monitor-audit-history');
  const { blobs } = await historyStore.list({ prefix: 'entries/' });

  const entries = await Promise.all(
    blobs.map((blob) => historyStore.getJSON(blob.key))
  );

  const sanitized = entries.filter(Boolean).sort((a: any, b: any) =>
    new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return new Response(JSON.stringify({ entries: sanitized }), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const config: Config = {
  path: '/.netlify/functions/monitor-audit-history',
};
