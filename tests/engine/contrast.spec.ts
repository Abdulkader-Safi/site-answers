import { expect, it } from 'vitest'

import { contrast, hardToRead } from '@/lib/contrast'

it('counts contrast as WCAG does', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21)
  expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2)
  const fine = { text: '#767676', background: '#ffffff', botBubble: '#ffffff', visitorBubble: '#ffffff', accent: '#000000', accentText: '#ffffff' }
  expect(hardToRead(fine)).toEqual([])
  expect(hardToRead({ ...fine, background: '#eeeeee' })).toEqual(['The text on the background: 3.9 to 1'])
  expect(hardToRead({ ...fine, text: '#76' })).toEqual([])
})
