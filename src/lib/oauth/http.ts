// Apps in a browser call these addresses from their own website. None of them uses cookies.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...cors, 'Cache-Control': 'no-store' } })

export const preflight = () => new Response(null, { status: 204, headers: cors })

/** The body as text, or empty when it is over 64 KB. */
export async function readText(request: Request) {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of (request.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length
    if (size > 64 * 1024) return ''
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}
