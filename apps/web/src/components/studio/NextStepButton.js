'use client'

import { useEffect, useRef, useState } from 'react'

// The next step of the phone order, over a list of 100 rows. It stays on screen from the first quantity on, as the save bar does:
// before that there is nothing to carry on with, and a button resting on the rows would only cover them. Without JavaScript it
// stays at the end of the list, a plain submit.
export function NextStepButton({ children, staying = false }) {
  const ref = useRef(null)
  const [stay, setStay] = useState(staying)
  useEffect(() => {
    const form = ref.current?.form
    if (!form) return
    // The filter field is in the same form: narrowing the list is not choosing anything.
    const onInput = (e) => {
      if (e.target.type !== 'search') setStay(true)
    }
    form.addEventListener('input', onInput)
    return () => form.removeEventListener('input', onInput)
  }, [])
  return (
    <button ref={ref} className={`btn btn-primary${stay ? ' stay-in-view' : ''}`} type="submit">
      {children}
    </button>
  )
}
