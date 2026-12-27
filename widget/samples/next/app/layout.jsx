export const metadata = { title: 'Next.js site' }

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <script async src={`${process.env.NEXT_PUBLIC_BOT}/widget.js`} data-project={process.env.NEXT_PUBLIC_KEY} />
      </body>
    </html>
  )
}
