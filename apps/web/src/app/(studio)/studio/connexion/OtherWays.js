'use client'

import { useEffect, useRef } from 'react'

// Remembered in this browser only: the server does not know which device used a key, and a sign-in screen has no one to ask.
const USED_HERE = 'studio-cle-ici'

// « Autres façons de se connecter »: closed for most people, open where a key already served, so Face ID stays one tap away.
// A plain <details>: the backup code still works without JavaScript.
export function OtherWays({ open = false, children }) {
  const ref = useRef(null)
  useEffect(() => {
    try {
      if (localStorage.getItem(USED_HERE) === '1' && ref.current) ref.current.open = true
    } catch {
      // Private window or blocked storage: the panel stays closed and still opens by hand.
    }
  }, [])
  return (
    <details className="st-autres" ref={ref} open={open || undefined}>
      <summary className="btn btn-text">Autres façons de se connecter</summary>
      {children}
    </details>
  )
}

// Around the key's button. Noted on the tap, the only sign this screen gets: someone who cancels just finds the panel open next time.
export function NoteKeyUse({ children }) {
  function note() {
    try {
      localStorage.setItem(USED_HERE, '1')
    } catch {
      // Same as above: nothing to remember, nothing breaks.
    }
  }
  return <div onClick={note}>{children}</div>
}
