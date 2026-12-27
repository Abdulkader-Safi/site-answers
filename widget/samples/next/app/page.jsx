import Link from 'next/link'

import { AskButton } from './ask-button'

export default function Page() {
  return (
    <main>
      <h1>A Next.js site</h1>
      <Link href="/two">Another page</Link> <AskButton />
    </main>
  )
}
