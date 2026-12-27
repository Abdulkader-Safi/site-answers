import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { commitTransaction, createLocalReq, initTransaction, killTransaction, type Payload, type PayloadRequest } from 'payload'

/** Makes everyone with the same key wait for each other, until the end of the transaction. */
export async function lock(req: PayloadRequest, key: string) {
  const { sessions } = req.payload.db as unknown as PostgresAdapter
  const session = sessions[String(await req.transactionID)]
  if (!session) throw new Error('A lock needs a transaction')
  await session.db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`)
}

/** Does all of the work or none of it, one at a time for each key. */
export async function inTransaction<T>(payload: Payload, key: string, work: (req: PayloadRequest) => Promise<T>): Promise<T> {
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  try {
    await lock(req, key)
    const result = await work(req)
    await commitTransaction(req)
    return result
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}
