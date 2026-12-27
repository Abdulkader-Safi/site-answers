type Text = string | null | undefined

/** An exact website address with nothing after it, such as https://example.com */
export const isOrigin = (value: Text): true | string => {
  const message = 'Use the exact address with no path, such as https://example.com'
  if (!value || !URL.canParse(value)) return message
  const { origin, protocol } = new URL(value)
  return origin === value && /^https?:$/.test(protocol) ? true : message
}

export const isWebAddress = (value: Text): true | string =>
  !value || (URL.canParse(value) && /^https?:$/.test(new URL(value).protocol))
    ? true
    : 'Use a full address that starts with https:// or http://'

/** In letters. An uploaded picture is kept as text in the project, and the widget loads it on every page. */
export const MAX_PICTURE = 100_000

/** A web address, or an uploaded picture. Only ever shown as an image, where an SVG cannot run code. */
export const isPicture = (value: Text): true | string => {
  if (!value?.startsWith('data:')) return isWebAddress(value)
  if (value.length > MAX_PICTURE) return 'This picture is too big.'
  return /^data:image\/(svg\+xml|png|jpeg|webp|gif);base64,[a-z0-9+/]+=*$/i.test(value) || 'Use an SVG, PNG, JPEG, WebP or GIF.'
}

export const isColour = (value: Text): true | string =>
  /^#[0-9a-f]{6}$/i.test(value ?? '') || 'Use a hex colour, such as #1a73e8'

export const isTimezone = (value: Text): true | string => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value || 'none' })
    return true
  } catch {
    return 'Use a timezone name, such as Europe/London'
  }
}

export const isSlug = (value: Text): true | string =>
  /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value ?? '') || 'Use small letters, numbers and hyphens'

/** Sent to by the server, so never without encryption. */
export const isHttps = (value: Text): true | string =>
  (value && URL.canParse(value) && new URL(value).protocol === 'https:') || 'Use a full address that starts with https://'
