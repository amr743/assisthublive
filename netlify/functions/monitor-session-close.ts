import type { Config } from '@netlify/functions';
import { getStore } from '@netlify/blobs';

export default async (request: Request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const payload = await request.json().catch(() => ({}));
  const historyStore = getStore('monitor-audit-history');
  const entry = {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    status: 'completed',
    overall_score: payload.overallScore ?? null,
    agent_id: payload.agentId ?? '',
    agent_name: payload.agentName ?? 'Unknown agent',
    transcript: payload.transcript ?? '',
    analysis: payload.analysis ?? null,
    session_id: payload.sessionId ?? null,
  };

  await historyStore.setJSON(`entries/${entry.created_at}-${entry.id}`, entry);
  return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json' } });
};

export const config: Config = {
  path: '/.netlify/functions/monitor-session-close',
};
