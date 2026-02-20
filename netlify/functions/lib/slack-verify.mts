// Slack Request Signature Verification
// Uses HMAC-SHA256 to verify that requests genuinely come from Slack

import { createHmac, timingSafeEqual } from 'node:crypto';

const FIVE_MINUTES_IN_SECONDS = 5 * 60;

export function verifySlackSignature(
  signingSecret: string,
  signature: string,
  timestamp: string,
  body: string
): boolean {
  // Reject requests older than 5 minutes to prevent replay attacks
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - parseInt(timestamp, 10)) > FIVE_MINUTES_IN_SECONDS) {
    return false;
  }

  const sigBasestring = `v0:${timestamp}:${body}`;
  const expectedSignature =
    'v0=' + createHmac('sha256', signingSecret).update(sigBasestring, 'utf8').digest('hex');

  try {
    return timingSafeEqual(
      Buffer.from(expectedSignature, 'utf8'),
      Buffer.from(signature, 'utf8')
    );
  } catch {
    return false;
  }
}

export function getVerificationHeaders(req: Request): {
  signature: string | null;
  timestamp: string | null;
} {
  return {
    signature: req.headers.get('x-slack-signature'),
    timestamp: req.headers.get('x-slack-request-timestamp'),
  };
}

export async function verifySlackRequest(req: Request, rawBody: string): Promise<boolean> {
  const signingSecret = Netlify.env.get('SLACK_SIGNING_SECRET');
  if (!signingSecret) {
    console.error('SLACK_SIGNING_SECRET not configured');
    return false;
  }

  const { signature, timestamp } = getVerificationHeaders(req);
  if (!signature || !timestamp) {
    console.error('Missing Slack signature headers');
    return false;
  }

  return verifySlackSignature(signingSecret, signature, timestamp, rawBody);
}
