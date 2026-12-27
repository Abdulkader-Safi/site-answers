'use client'
import { useField } from '@payloadcms/ui'

/** The browser's own colour picker, inside the box of the hex code. */
export function ColourPicker({ path }: { path: string }) {
  const { value, setValue, disabled } = useField<string>({ path })
  return (
    <input
      type="color"
      aria-label={`Pick a colour: ${path.split('.').at(-1)!.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}`}
      disabled={disabled}
      // The picker only takes a full code, and the box can hold a half typed one.
      value={/^#[0-9a-f]{6}$/i.test(value ?? '') ? value : '#000000'}
      onChange={(event) => setValue(event.target.value)}
      style={{ position: 'absolute', insetInlineEnd: '8px', bottom: '8px', width: '40px', height: '24px', padding: 0, border: 0, background: 'none', cursor: 'pointer' }}
    />
  )
}
