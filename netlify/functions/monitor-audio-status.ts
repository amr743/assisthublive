import type { Config } from '@netlify/functions';
import { getStore } from '@netlify/blobs';

export default async (request: Request) => {
  const sessionId = new URL(request.url).searchParams.get('sessionId');
  if (!sessionId) {
    return new Response(JSON.stringify({ error: 'Missing sessionId' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const sessionsStore = getStore('monitor-sessions');
  const data = await sessionsStore.getJSON(`audio-status/${sessionId}`);

  if (!data) {
    return new Response(JSON.stringify({ error: 'Session not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const config: Config = {
  path: '/.netlify/functions/monitor-audio-status',
};
