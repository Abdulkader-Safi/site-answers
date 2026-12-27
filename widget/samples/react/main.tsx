import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

/** A single-page app: it changes page without loading one. */
function App() {
  const [path, setPath] = useState(location.pathname)
  useEffect(() => {
    const back = () => setPath(location.pathname)
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, [])
  const go = (to: string) => {
    history.pushState(null, '', to)
    setPath(to)
  }
  return (
    <main>
      <h1>{path === '/second' ? 'A second React page' : 'A React app'}</h1>
      <button type="button" onClick={() => go('/second')}>
        Another page
      </button>{' '}
      <button type="button" onClick={() => window.SiteAnswers?.open({ question: 'What services do you offer?' })}>
        Ask about services
      </button>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
