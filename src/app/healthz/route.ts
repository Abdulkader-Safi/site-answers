import config from '@payload-config'
import { getPayload } from 'payload'

export const dynamic = 'force-dynamic'

/** 200 when the app can reach its database, 503 when it cannot. It never says why. */
export async function GET() {
  try {
    const payload = await getPayload({ config })
    await payload.db.pool.query('select 1')
    return Response.json({ ok: true })
  } catch {
    return Response.json({ ok: false }, { status: 503 })
  }
}
