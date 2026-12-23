'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

// Hide « Pour bien démarrer » on this device, or bring it back. A small cookie, so the server leaves the list out and the
// screen does not flash it first. Nothing to do without JavaScript: the button only appears with it.
export function StartToggle({ cookie, label, hide = false }) {
  const router = useRouter()
  const [js, setJs] = useState(false)
  useEffect(() => setJs(true), [])
  if (!js) return null
  const onClick = () => {
    document.cookie = `${cookie}=${hide ? 'masque' : ''}; Path=/; Max-Age=${hide ? 60 * 60 * 24 * 365 : 0}; SameSite=Lax`
    router.refresh()
  }
  return (
    <button type="button" className="btn btn-text" onClick={onClick}>
      {label}
    </button>
  )
}
