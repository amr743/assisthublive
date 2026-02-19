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

const parseRange = (rangeHeader: string | null, size: number) => {
  if (!rangeHeader) return null;
  const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
  if (!match) return null;

  const startStr = match[1];
  const endStr = match[2];
  let start = startStr ? parseInt(startStr, 10) : NaN;
  let end = endStr ? parseInt(endStr, 10) : NaN;

  if (Number.isNaN(start) && Number.isNaN(end)) return null;

  if (Number.isNaN(start)) {
    const suffixLength = end;
    if (!suffixLength || suffixLength <= 0) return null;
    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  } else {
    if (Number.isNaN(end) || end >= size) {
      end = size - 1;
    }
  }

  if (start < 0 || end < start || start >= size) return null;
  return { start, end };
};

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const sessionId = url.searchParams.get('sessionId');
  if (!sessionId) {
    return Response.json({ error: 'Missing sessionId' }, { status: 400 });
  }

  const store = getMonitorStore(context);
  const audioKey = `monitor/audio/${sessionId}.mp3`;
  const audioBuffer = await store.get(audioKey, { type: 'arrayBuffer' });

  if (!audioBuffer) {
    return Response.json({ error: 'Audio not found' }, { status: 404 });
  }

  const totalSize = (audioBuffer as ArrayBuffer).byteLength;
  const rangeHeader = req.headers.get('range');
  const range = parseRange(rangeHeader, totalSize);
  const headers: Record<string, string> = {
    'Content-Type': 'audio/mpeg',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  };

  if (!range) {
    if (rangeHeader) {
      return new Response(null, {
        status: 416,
        headers: {
          ...headers,
          'Content-Range': `bytes */${totalSize}`,
        },
      });
    }
    headers['Content-Length'] = String(totalSize);
    return new Response(audioBuffer as ArrayBuffer, { status: 200, headers });
  }

  const { start, end } = range;
  const chunk = (audioBuffer as ArrayBuffer).slice(start, end + 1);
  headers['Content-Length'] = String(end - start + 1);
  headers['Content-Range'] = `bytes ${start}-${end}/${totalSize}`;

  return new Response(chunk, { status: 206, headers });
};

export const config: Config = {
  path: '/api/monitor/audio',
};
