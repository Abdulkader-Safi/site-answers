'use client'
import { Link } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'

export function TestLink() {
  const here = usePathname() === '/admin/test'
  return (
    <Link className="nav__link" href="/admin/test" aria-current={here ? 'page' : undefined}>
      <span className="nav__link-label">Test the bot</span>
    </Link>
  )
}
