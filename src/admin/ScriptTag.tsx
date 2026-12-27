'use client'
import { Button, toast, useField } from '@payloadcms/ui'

import { Panel } from './Panel'

/** Reads the key from the form, so that a replaced key shows at once. */
export function ScriptTag({ address }: { address: string }) {
  const { value: key } = useField<string>({ path: 'publicKey' })
  const tag = `<script async src="${address}/widget.js" data-project="${key}"></script>`
  const copy = () =>
    navigator.clipboard.writeText(tag).then(
      () => toast.success('Copied.'),
      () => toast.error('Your browser did not allow it. Select the text and copy it.'),
    )
  return (
    <Panel title="Script tag">
      <p>Paste it before the closing body tag on every page of the website.</p>
      <pre className="sa-code">
        <code>{tag}</code>
      </pre>
      <Button buttonStyle="secondary" size="small" margin={false} onClick={() => void copy()}>
        Copy the script tag
      </Button>
    </Panel>
  )
}
