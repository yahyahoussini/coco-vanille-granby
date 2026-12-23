'use client'

import { useEffect, useRef, useState } from 'react'

const plain = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

// A field that narrows a long list as you type (« paris » finds « Paris-Brest », « gateau » finds « Gâteau »). It only hides
// rows, so a quantity typed in a hidden row still counts. Without JavaScript the whole list stays and the field goes away.
export function RowFilter({ list, label, placeholder = '' }) {
  const [none, setNone] = useState(false)
  const input = useRef(null)
  const apply = () => {
    const box = document.getElementById(list)
    if (!box) return
    const q = plain(input.current?.value).trim()
    let shown = 0
    for (const row of box.children) {
      const hit = !q || plain(row.textContent).includes(q)
      row.hidden = !hit
      if (hit) shown += 1
    }
    setNone(shown === 0)
  }
  // Typed before the page was ready, or a list that came back from the server: same filter.
  useEffect(apply)
  return (
    <div className="field row-filter">
      <noscript>
        <style>{'.row-filter{display:none}'}</style>
      </noscript>
      <label htmlFor={`filtre-${list}`}>{label}</label>
      <input
        ref={input}
        id={`filtre-${list}`}
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        placeholder={placeholder}
        onInput={apply}
        onKeyDown={(e) => {
          // Inside the phone order's form: Enter must not send the order to the next step.
          if (e.key === 'Enter') e.preventDefault()
        }}
      />
      {none && (
        <span className="hint" role="status">
          Rien ne correspond.
        </span>
      )}
    </div>
  )
}
