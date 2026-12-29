import config from '@payload-config'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { checkRequest } from '@/lib/oauth/authorize'
import { onThisComputer } from '@/lib/oauth/clients'

import { answer } from './actions'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/** Where an app sends someone who wants to connect it. */
export default async function ConnectPage({ searchParams }: Props) {
  const query = new URLSearchParams(Object.entries(await searchParams).flatMap(([name, value]) => [value ?? []].flat().map((one) => [name, one])))
  const payload = await getPayload({ config })
  const sent = await headers()
  const request = await checkRequest(payload, query, sent)
  if (!request) {
    return (
      <>
        <h1>This link does not work</h1>
        <p>Start again from the app that you want to connect.</p>
      </>
    )
  }
  const { user } = await payload.auth({ headers: sent })
  if (!user) redirect(`/admin/login?redirect=${encodeURIComponent(`/oauth/authorize?${query}`)}`)
  return (
    <>
      <h1>Connect {request.client.name} to Site Answers?</h1>
      <p>
        You are signed in as {user.email}. The app will be able to read and write the entries of your projects, read missed questions and
        start imports. It cannot see requests or conversations of visitors, unless you give it full access.
      </p>
      {onThisComputer(request.redirectUri) && (
        <p className="note">This goes to a program on your own computer. Go on only if you just started it yourself.</p>
      )}
      <form action={answer}>
        <input type="hidden" name="request" value={query.toString()} />
        <label>
          <input type="checkbox" name="canPublish" />
          <span>Let it publish too. Without this it writes drafts, and you publish them.</span>
        </label>
        <label>
          <input type="checkbox" name="fullAccess" />
          <span>
            Give it full access. It can then read requests and conversations, with the names and emails in them, and change actions, sources
            and project settings. Those changes are live at once.
          </span>
        </label>
        <div className="buttons">
          <button className="main" name="answer" value="connect">
            Connect
          </button>
          <button name="answer" value="cancel">
            Cancel
          </button>
        </div>
      </form>
      <p>You go back to {new URL(request.redirectUri).host} after this.</p>
    </>
  )
}
