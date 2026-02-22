const { getStore } = require('@netlify/blobs');

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const normalizeHeaderValue = (headers, key) => {
  if (!headers) return '';
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) return v || '';
  }
  return '';
};

const parseMultipart = (bodyBuffer, contentTypeHeader) => {
  const boundaryMatch = /boundary=([^;]+)/i.exec(contentTypeHeader || '');
  if (!boundaryMatch) return null;

  const boundary = Buffer.from(`--${boundaryMatch[1]}`);
  const parts = [];
  let cursor = bodyBuffer.indexOf(boundary);

  while (cursor !== -1) {
    const nextBoundary = bodyBuffer.indexOf(boundary, cursor + boundary.length);
    if (nextBoundary === -1) break;

    const part = bodyBuffer.slice(cursor + boundary.length + 2, nextBoundary - 2);
    if (part.length > 0) parts.push(part);
    cursor = nextBoundary;
  }

  for (const part of parts) {
    const headerEnd = part.indexOf(Buffer.from('\r\n\r\n'));
    if (headerEnd === -1) continue;

    const rawHeaders = part.slice(0, headerEnd).toString('utf8');
    const payload = part.slice(headerEnd + 4);

    const disposition = /content-disposition:\s*([^\r\n]+)/i.exec(rawHeaders)?.[1] || '';
    if (!/filename=/i.test(disposition)) continue;

    const filename = /filename="?([^";]+)"?/i.exec(disposition)?.[1] || 'upload';
    const fileContentType = /content-type:\s*([^\r\n]+)/i.exec(rawHeaders)?.[1] || '';
    return { filename, contentType: fileContentType, bytes: payload };
  }

  return null;
};

const detectExt = (contentType, filename) => {
  const lowerType = (contentType || '').toLowerCase();
  const lowerName = (filename || '').toLowerCase();

  if (lowerType.includes('wav')) return 'wav';
  if (lowerType.includes('mpeg') || lowerName.endsWith('.mp3')) return 'mp3';
  return 'wav';
};

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  const contentTypeHeader = normalizeHeaderValue(event.headers, 'content-type');
  const rawBuffer = Buffer.from(event.body || '', event.isBase64Encoded ? 'base64' : 'utf8');

  const sessionId = event.queryStringParameters?.sessionId || event.queryStringParameters?.id;
  if (!sessionId) {
    return json(400, { error: 'Missing sessionId query parameter' });
  }

  let filename = normalizeHeaderValue(event.headers, 'x-file-name') || `upload-${sessionId}`;
  let detectedContentType = contentTypeHeader;
  let fileBytes = rawBuffer;

  if (contentTypeHeader.toLowerCase().includes('multipart/form-data')) {
    const parsed = parseMultipart(rawBuffer, contentTypeHeader);
    if (!parsed) {
      return json(400, { error: 'Unable to parse multipart payload' });
    }
    filename = parsed.filename || filename;
    detectedContentType = parsed.contentType || detectedContentType;
    fileBytes = parsed.bytes;
  }

  const ext = detectExt(detectedContentType, filename);
  const contentType = ext === 'mp3' ? 'audio/mpeg' : 'audio/wav';
  const store = getStore('assisthublive');

  const audioPath = `monitor/audio/${sessionId}.${ext}`;
  const statusPath = `monitor/status/${sessionId}.json`;

  await store.set(audioPath, fileBytes, {
    contentType,
    metadata: {
      sessionId,
      filename,
      ext,
    },
  });

  const status = {
    sessionId,
    filename,
    ext,
    contentType,
    createdAt: new Date().toISOString(),
  };

  await store.set(statusPath, JSON.stringify(status), {
    contentType: 'application/json',
  });

  return json(200, {
    ok: true,
    sessionId,
    audioPath: audioPath,
    statusPath: statusPath,
    ext,
    contentType,
  });
};
