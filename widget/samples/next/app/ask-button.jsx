'use client'

export function AskButton() {
  return (
    <button type="button" onClick={() => window.SiteAnswers?.open({ question: 'What services do you offer?' })}>
      Ask about services
    </button>
  )
}
