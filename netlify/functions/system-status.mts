import type { Config, Context } from '@netlify/functions'
import { getStore } from '@netlify/blobs'

const store = getStore({ name: 'system-metrics', consistency: 'strong' })
const REQUEST_COUNT_KEY = 'request-count'

async function nextRequestCount() {
  const current = await store.get(REQUEST_COUNT_KEY, { type: 'json' })
  const total = (current as { total?: number } | null)?.total ?? 0
  const nextTotal = total + 1

  await store.setJSON(REQUEST_COUNT_KEY, {
    total: nextTotal,
    updatedAt: new Date().toISOString(),
  })

  return nextTotal
}

export default async (_req: Request, context: Context) => {
  const totalRequests = await nextRequestCount()

  return Response.json({
    ok: true,
    timestamp: new Date().toISOString(),
    totalRequests,
    deploy: {
      context: context.deploy?.context ?? 'unknown',
      id: context.deploy?.id ?? 'unknown',
      published: context.deploy?.published ?? false,
    },
    site: {
      name: context.site?.name ?? 'unknown',
      url: context.site?.url ?? 'unknown',
    },
    runtime: {
      node: typeof process !== 'undefined' ? process.version : 'unknown',
      region: context.server?.region ?? 'unknown',
    },
  })
}

export const config: Config = {
  path: '/api/system/status',
  method: ['GET'],
}
