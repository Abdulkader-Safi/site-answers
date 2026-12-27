'use client'
import { useAllFormFields } from '@payloadcms/ui'
import { reduceFieldsToValues } from 'payload/shared'
import { useEffect, useRef, useState } from 'react'

import { mount, type Config } from '../../widget/src/view'
import { hardToRead } from '../lib/contrast'
import type { Project } from '../payload-types'

const SAMPLE = 'Answers look like this, with **bold** words and [links](https://example.com).'

/** The real widget, drawn from the form as it is now, before it is saved. */
export function LookPreview() {
  const [fields] = useAllFormFields()
  const project = reduceFieldsToValues(fields, true) as Partial<Project>
  const chosen = JSON.stringify(project.suggestedEntries ?? [])
  const [suggestions, setSuggestions] = useState<Config['suggestions']>([])
  const place = useRef<HTMLDivElement>(null)
  const chat = useRef<ReturnType<typeof mount> | null>(null)
  const sample = useRef({ from: 'bot' as const, id: 'sample', text: SAMPLE, outcome: 'answered' as const, suggestions })

  const { botName, title, subtitle, avatarUrl, greeting, theme } = project
  const config = JSON.stringify({
    name: botName || 'Bot',
    title: title || botName || 'Bot',
    subtitle: subtitle || null,
    avatarUrl: avatarUrl || null,
    greeting: greeting || '',
    theme,
    suggestions,
  })
  const first = useRef(config)
  const button = JSON.stringify([theme?.buttonShows, theme?.buttonText, theme?.icon, theme?.buttonImage, theme?.buttonImageFit, theme?.icon === 'avatar' && avatarUrl])
  const shown = useRef(button)
  const warnings = hardToRead(theme ?? {})
  const [broken, setBroken] = useState<string | null>(null)
  const own = theme?.icon === 'image'
  const onButton = own ? theme.buttonImage : avatarUrl
  const missing = !onButton && theme?.buttonShows !== 'text' && (own || theme?.icon === 'avatar')
  const pictureProblem = missing
    ? `The button shows a speech bubble, because there is no ${own ? 'button image' : 'picture of the bot'} yet.`
    : broken && (broken === avatarUrl || broken === onButton) && 'The picture does not load. Check its address.'

  useEffect(() => {
    let old = false
    for (const src of new Set([avatarUrl, onButton])) {
      if (!src) continue
      const picture = new Image()
      picture.referrerPolicy = 'no-referrer'
      picture.onerror = () => old || setBroken(src)
      picture.src = src
    }
    return () => void (old = true)
  }, [avatarUrl, onButton])

  useEffect(() => {
    const ids = (JSON.parse(chosen) as (number | { id: number })[]).map((entry) => (typeof entry === 'object' ? entry.id : entry))
    const stop = new AbortController()
    const load = async () => {
      if (!ids.length) return setSuggestions([])
      const response = await fetch(`/api/entries?depth=0&limit=4&where[id][in]=${ids.join(',')}`, { signal: stop.signal })
      const { docs = [] } = (await response.json()) as { docs?: { id: number; title: string }[] }
      setSuggestions(ids.flatMap((id) => docs.filter((doc) => doc.id === id).map((doc) => ({ id: String(id), label: doc.title }))))
    }
    load().catch(() => {})
    return () => stop.abort()
  }, [chosen])

  useEffect(() => {
    const made = mount(JSON.parse(first.current), {
      parent: place.current!,
      saved: {
        open: true,
        draft: '',
        items: [
          { from: 'visitor', label: 'What does a question look like?', status: 'sent', clientMessageId: 'sample' },
          sample.current,
        ],
      },
      ask: async () => [{ id: 'sample', text: 'This is only a preview. Try real questions under **Test the bot**.', outcome: 'answered' }],
      rate: async () => {},
    })
    chat.current = made
    return () => made.remove()
  }, [])

  useEffect(() => {
    const next = JSON.parse(config) as Config
    sample.current.suggestions = next.suggestions
    // The button is under the open chat, so a change to it closes the chat.
    if (next.theme) chat.current?.update(next, shown.current === button ? undefined : false)
    shown.current = button
  }, [config, button])

  return (
    <div style={{ position: 'sticky', top: '120px', alignSelf: 'flex-start', flex: '1 1 0', minWidth: '280px' }}>
      <span className="field-label">Preview</span>
      {/* The transform keeps the chat inside this box, where on a website it is fixed to the window. */}
      <div
        ref={place}
        data-testid="preview"
        style={{ position: 'relative', transform: 'translateZ(0)', height: '640px', overflow: 'hidden', background: '#fff', border: '1px solid var(--theme-elevation-150)' }}
      />
      <p style={{ margin: '8px 0' }}>Not saved yet. Close or open the chat to see its button or its window. On the website it can use the website&apos;s own font.</p>
      <div role="status">
        {pictureProblem && <p style={{ margin: '0 0 8px', padding: '12px 16px', borderLeft: '4px solid var(--theme-warning-500)' }}>{pictureProblem}</p>}
        {warnings.length > 0 && (
          <div style={{ padding: '12px 16px', borderLeft: '4px solid var(--theme-warning-500)' }}>
            <p style={{ margin: '0 0 8px' }}>Some text is hard to read. Aim for a contrast of at least 4.5 to 1.</p>
            <ul style={{ margin: 0, paddingLeft: '20px' }}>
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
