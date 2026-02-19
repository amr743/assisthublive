const { getStore } = require('@netlify/blobs');

const parseRange = (rangeHeader, totalSize) => {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=')) return null;

  const [startRaw, endRaw] = rangeHeader.replace('bytes=', '').split('-');
  let start = startRaw === '' ? 0 : Number(startRaw);
  let end = endRaw === '' ? totalSize - 1 : Number(endRaw);

  if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalSize) return null;
  if (end >= totalSize) end = totalSize - 1;

  return { start, end };
};

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      body: 'Method not allowed',
    };
  }

  const sessionId = event.queryStringParameters?.sessionId || event.queryStringParameters?.id;
  if (!sessionId) {
    return { statusCode: 400, body: 'Missing sessionId' };
  }

  const store = getStore('assisthublive');
  const statusKey = `monitor/status/${sessionId}.json`;
  const statusRaw = await store.get(statusKey, { type: 'text' });

  let ext = 'wav';
  let contentType = 'audio/wav';

  if (statusRaw) {
    try {
      const status = JSON.parse(statusRaw);
      ext = status.ext === 'mp3' ? 'mp3' : 'wav';
      contentType = status.contentType || (ext === 'mp3' ? 'audio/mpeg' : 'audio/wav');
    } catch {
      // Fall back to defaults
    }
  }

  let audioKey = `monitor/audio/${sessionId}.${ext}`;
  let blobBuffer = await store.get(audioKey, { type: 'arrayBuffer' });

  if (!blobBuffer && ext === 'wav') {
    audioKey = `monitor/audio/${sessionId}.mp3`;
    blobBuffer = await store.get(audioKey, { type: 'arrayBuffer' });
    ext = 'mp3';
    contentType = 'audio/mpeg';
  }

  if (!blobBuffer) {
    return { statusCode: 404, body: 'Audio not found' };
  }

  const fullBuffer = Buffer.from(blobBuffer);
  const totalSize = fullBuffer.length;
  const rangeHeader = event.headers?.range || event.headers?.Range;
  const parsedRange = parseRange(rangeHeader, totalSize);

  const baseHeaders = {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
    'X-Audio-Path': audioKey,
  };

  if (!parsedRange) {
    return {
      statusCode: 200,
      headers: {
        ...baseHeaders,
        'Content-Length': String(totalSize),
      },
      body: fullBuffer.toString('base64'),
      isBase64Encoded: true,
    };
  }

  const { start, end } = parsedRange;
  const chunk = fullBuffer.subarray(start, end + 1);

  return {
    statusCode: 206,
    headers: {
      ...baseHeaders,
      'Content-Length': String(chunk.length),
      'Content-Range': `bytes ${start}-${end}/${totalSize}`,
    },
    body: chunk.toString('base64'),
    isBase64Encoded: true,
  };
};
