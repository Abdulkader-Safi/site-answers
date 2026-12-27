import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const key = () => {
  const value = process.env.ENCRYPTION_KEY ?? ''
  if (!/^[0-9a-f]{64}$/i.test(value)) throw new Error('ENCRYPTION_KEY must be 64 hex characters. Make one with: openssl rand -hex 32')
  return Buffer.from(value, 'hex')
}

/** AES-256-GCM. The result holds the IV (12 bytes), the tag (16 bytes) and the encrypted text. */
export function encrypt(text: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64')
}

/** Throws when the value was changed, or was encrypted with another key. */
export function decrypt(value: string) {
  const bytes = Buffer.from(value, 'base64')
  const decipher = createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12), { authTagLength: 16 })
  decipher.setAuthTag(bytes.subarray(12, 28))
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8')
}
