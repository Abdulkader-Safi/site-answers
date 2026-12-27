import { json, preflight } from '@/lib/oauth/http'
import { authorizationServer } from '@/lib/oauth/metadata'

// The address comes from .env when the app starts, not when it is built.
export const dynamic = 'force-dynamic'
export const GET = () => json(authorizationServer())
export const OPTIONS = preflight
