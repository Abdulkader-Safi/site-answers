'use client'
import { CopyToClipboard, useField } from '@payloadcms/ui'

/** Reads the key from the form, so that a replaced key shows at once. */
export function ScriptTag({ address }: { address: string }) {
  const { value: key } = useField<string>({ path: 'publicKey' })
  const tag = `<script async src="${address}/widget.js" data-project="${key}"></script>`
  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <span className="field-label">
        Script tag <CopyToClipboard value={tag} defaultMessage="Copy the script tag" />
      </span>
      <code style={{ display: 'block', overflowWrap: 'anywhere' }}>{tag}</code>
    </div>
  )
}
