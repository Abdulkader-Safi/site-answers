'use client'
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'

import { markdown } from '../../widget/src/markdown'

/** An answer as the visitor saw it, built by the widget's own code, so that nothing in it can run. */
export function MessageText({ text }: { text: string }) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => box.current?.replaceChildren(markdown(text)), [text])
  return <div className="sa-chat__text" ref={box} />
}

const SHOWN = { day: { dateStyle: 'full' }, time: { timeStyle: 'short' }, both: { dateStyle: 'full', timeStyle: 'short' } } as const

/** In the time zone of the person who looks, as in the rest of the dashboard. The server does not know it. */
export function LocalTime({ at, show }: { at: string; show: keyof typeof SHOWN }) {
  const text = useSyncExternalStore(
    () => () => {},
    () => new Date(at).toLocaleString('en', SHOWN[show]),
    () => '',
  )
  return <time dateTime={at}>{text}</time>
}
