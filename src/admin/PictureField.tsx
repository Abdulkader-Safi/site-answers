'use client'
import { Button, FieldDescription, FieldError, FieldLabel, useField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'
import { useRef, useState } from 'react'

import { MAX_PICTURE } from '../lib/validate'

/** Twice the size of the button, for sharp screens. */
const SIDE = 128

const load = (src: string) =>
  new Promise<HTMLImageElement>((done, failed) => {
    const picture = new Image()
    picture.onload = () => done(picture)
    picture.onerror = () => failed(new Error('This file is not an image that a browser can show.'))
    picture.src = src
  })

/** The file as text that fits in the project itself, so there is no file to store or back up. */
async function shrink(file: File): Promise<string> {
  const data = await new Promise<string>((done) => {
    const reader = new FileReader()
    reader.onload = () => done(String(reader.result))
    reader.readAsDataURL(file)
  })
  const picture = await load(data)
  if (file.type === 'image/svg+xml') {
    if (data.length > MAX_PICTURE) throw new Error('This SVG is too big. Use one of up to 70 KB.')
    return data
  }
  const scale = Math.min(1, SIDE / Math.min(picture.width, picture.height), (SIDE * 4) / Math.max(picture.width, picture.height))
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(picture.width * scale)), height: Math.max(1, Math.round(picture.height * scale)) })
  canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height)
  // Safari cannot write WebP and gives a PNG.
  const small = canvas.toDataURL('image/webp', 0.9)
  if (small.length > MAX_PICTURE) throw new Error('This image is too big. Try a square one.')
  return small
}

/** A picture from a file, or from its web address. */
export const PictureField: TextFieldClientComponent = ({ path: given, field }) => {
  const { value, setValue, path, showError, disabled } = useField<string>({ potentiallyStalePath: given })
  const chooser = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState('')
  const uploaded = value?.startsWith('data:')
  const id = `field-${path.replaceAll('.', '__')}`

  const choose = async (file: File | undefined) => {
    if (!file) return
    setProblem('')
    try {
      setValue(await shrink(file))
    } catch (error) {
      setProblem((error as Error).message)
    }
    // So that the same file can be chosen again.
    chooser.current!.value = ''
  }

  return (
    <div className="field-type text">
      <FieldLabel label={field.label} path={path} htmlFor={uploaded ? undefined : id} />
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError} />
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          {uploaded ? (
            // eslint-disable-next-line @next/next/no-img-element -- It is in the page already.
            <img src={value} alt="The uploaded picture" style={{ height: '40px', maxWidth: '120px', objectFit: 'contain' }} />
          ) : (
            <input id={id} type="text" value={value ?? ''} placeholder="https://" disabled={disabled} onChange={(event) => setValue(event.target.value)} style={{ flex: 1, minWidth: 0 }} />
          )}
          <Button buttonStyle="secondary" size="small" margin={false} disabled={disabled} onClick={() => chooser.current?.click()}>
            {uploaded ? 'Change' : 'Upload'}
          </Button>
          {uploaded && (
            <Button buttonStyle="secondary" size="small" margin={false} disabled={disabled} onClick={() => setValue('')}>
              Remove
            </Button>
          )}
          <input ref={chooser} type="file" hidden data-testid={`${id}-file`} accept="image/svg+xml,image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={(event) => void choose(event.target.files?.[0])} />
        </div>
      </div>
      <p role="alert" style={{ margin: 0, color: 'var(--theme-error-500)' }}>{problem}</p>
      <FieldDescription description={field.admin?.description} path={path} />
    </div>
  )
}
