import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = { title: 'Connect an app - Site Answers', robots: { index: false } }

const css = `
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100dvh; display: grid; place-items: center; font: 16px/1.5 system-ui, sans-serif; }
  main { box-sizing: border-box; width: 100%; max-width: 480px; padding: 24px; overflow-wrap: anywhere; }
  h1 { font-size: 24px; line-height: 1.3; margin: 0 0 16px; }
  label { display: flex; gap: 10px; align-items: baseline; margin: 24px 0; }
  .buttons { display: flex; gap: 12px; }
  button { font: inherit; padding: 10px 20px; border-radius: 6px; border: 1px solid; background: transparent; color: inherit; cursor: pointer; }
  button.main { background: light-dark(#1d1d1f, #f5f5f7); color: light-dark(#fff, #1d1d1f); }
  .note { border-left: 3px solid; padding-left: 12px; }
`

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <style>{css}</style>
        <main>{children}</main>
      </body>
    </html>
  )
}
