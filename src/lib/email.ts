import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import type { EmailAdapter } from 'payload'

/** Payload's own stand-in writes the recipient to the log. This one does not. */
const notConfigured: EmailAdapter = ({ payload }) => ({
  name: 'not-configured',
  defaultFromName: 'Site Answers',
  defaultFromAddress: '',
  sendEmail: async () => payload.logger.warn('An email was not sent, because SMTP_HOST is empty.'),
})

export const email = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM } = process.env
  if (!SMTP_HOST) return notConfigured
  const port = Number(SMTP_PORT || 587)
  return nodemailerAdapter({
    defaultFromName: 'Site Answers',
    defaultFromAddress: EMAIL_FROM || '',
    // A mail server that is down must not hold up the start.
    skipVerify: true,
    transportOptions: {
      host: SMTP_HOST,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 30_000,
      port,
      secure: port === 465,
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    },
  })
}
