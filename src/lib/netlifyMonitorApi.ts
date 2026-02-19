export interface UploadResponse {
  sessionId: string;
  status: 'processing' | 'ready' | 'failed';
  fileName: string;
}

export interface AudioStatusResponse {
  sessionId: string;
  status: 'processing' | 'ready' | 'failed';
  fileName: string;
  storagePath: string;
  playableUrl?: string;
  duration?: number;
  error?: string;
}

export interface SessionClosePayload {
  sessionId?: string;
  agentId?: string;
  agentName?: string;
  overallScore?: number;
  transcript?: string;
  analysis?: unknown;
}

const fn = (name: string) => `/.netlify/functions/${name}`;

export async function uploadMonitorAudio(file: File): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append('audio', file);

  const response = await fetch(fn('monitor-audio-upload'), {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Upload failed');
  }

  return response.json();
}

export async function getMonitorAudioStatus(sessionId: string): Promise<AudioStatusResponse> {
  const response = await fetch(`${fn('monitor-audio-status')}?sessionId=${encodeURIComponent(sessionId)}`);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Unable to fetch audio status');
  }

  return response.json();
}

export function sendMonitorSessionClose(payload: SessionClosePayload) {
  const body = JSON.stringify(payload);
  navigator.sendBeacon(fn('monitor-session-close'), new Blob([body], { type: 'application/json' }));
}
