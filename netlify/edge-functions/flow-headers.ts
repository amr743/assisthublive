import type { Config, Context } from '@netlify/edge-functions'

function buildFlowId() {
  return crypto.randomUUID()
}

export default async (req: Request, context: Context) => {
  const response = await context.next()
  const url = new URL(req.url)
  const flowId = buildFlowId()

  response.headers.set('x-flow-id', flowId)
  response.headers.set('x-flow-path', url.pathname)

  if (context.requestId) {
    response.headers.set('x-request-id', context.requestId)
  }

  if (context.server?.region) {
    response.headers.set('x-edge-region', context.server.region)
  }

  if (context.geo?.country?.code) {
    response.headers.set('x-geo-country', context.geo.country.code)
  }

  return response
}

export const config: Config = {
  path: '/api/*',
}
