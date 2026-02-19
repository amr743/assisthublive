const { getStore } = require('@netlify/blobs');

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  let payload = {};
  try {
    payload = event.body ? JSON.parse(event.body) : {};
  } catch {
    return json(400, { error: 'Invalid JSON body' });
  }

  const sessionId = payload.sessionId || event.queryStringParameters?.sessionId;
  if (!sessionId) {
    return json(400, { error: 'Missing sessionId' });
  }

  const store = getStore('assisthublive');
  const statusKey = `monitor/status/${sessionId}.json`;
  const statusRaw = await store.get(statusKey, { type: 'text' });

  let status = statusRaw ? JSON.parse(statusRaw) : {};
  const ext = status.ext === 'mp3' ? 'mp3' : 'wav';
  const contentType = status.contentType || (ext === 'mp3' ? 'audio/mpeg' : 'audio/wav');

  const audioKey = `monitor/audio/${sessionId}.${ext}`;
  const audioExists = await store.get(audioKey, { type: 'arrayBuffer' });
  if (!audioExists) {
    return json(404, { error: 'Audio blob not found', audioKey });
  }

  status = {
    ...status,
    sessionId,
    ext,
    contentType,
    audioKey,
    analyzedAt: new Date().toISOString(),
  };

  await store.set(statusKey, JSON.stringify(status), {
    contentType: 'application/json',
  });

  return json(200, { ok: true, status });
};
