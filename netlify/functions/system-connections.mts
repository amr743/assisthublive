import type { Config } from '@netlify/functions'

const REQUIRED_VARIABLES = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
]

const OPTIONAL_VARIABLES = ['SUPABASE_URL', 'SUPABASE_ANON_KEY']

function mapVariables(names: string[]) {
  return names.map((name) => ({
    name,
    configured: Netlify.env.has(name),
  }))
}

export default async () => {
  return Response.json({
    ok: true,
    required: mapVariables(REQUIRED_VARIABLES),
    optional: mapVariables(OPTIONAL_VARIABLES),
  })
}

export const config: Config = {
  path: '/api/system/connections',
  method: ['GET'],
}
