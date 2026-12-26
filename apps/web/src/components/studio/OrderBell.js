'use client'

import { useEffect, useState } from 'react'

const RETRY_MS = 60 * 1000

// Two short tones; browsers allow them after the first tap on the page.
function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    ;[0, 0.18].forEach((t, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = i ? 1046 : 784
      g.gain.setValueAtTime(0.15, ctx.currentTime + t)
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.15)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + t)
      o.stop(ctx.currentTime + t + 0.16)
    })
    // One per ring, on a tablet that stays open for days: it is given back.
    setTimeout(() => ctx.close().catch(() => {}), 1000)
  } catch {
    // no audio: the lists still refresh
  }
}

// The shop's shared tablet rings for each new order (16 §6.1), whatever the screen: Vitrine as well as Aujourd'hui, and
// « Qui utilise la tablette? » where it goes after 30 quiet minutes. There, `notice` also says it, with no name, and says
// when the tablet no longer hears the orders.
export function OrderBell({ notice = false }) {
  const [rang, setRang] = useState(false)
  const [mute, setMute] = useState(false)
  useEffect(() => {
    if (!('EventSource' in window)) return undefined
    let source = null
    let retry = null
    const onOrder = (e) => {
      let isNew = false
      try {
        isNew = JSON.parse(e.data).nouvelle === true
      } catch {
        // not ours
      }
      if (!isNew) return
      beep()
      setRang(true)
    }
    const listen = () => {
      source = new EventSource('/svc/evenements/')
      source.addEventListener('open', () => setMute(false))
      source.addEventListener('commande', onOrder)
      // The browser reconnects by itself after a cut, never after an error page (server restarting, session over).
      source.addEventListener('error', () => {
        if (source.readyState !== EventSource.CLOSED) return
        setMute(true)
        retry = setTimeout(listen, RETRY_MS)
      })
    }
    listen()
    return () => {
      clearTimeout(retry)
      source.close()
    }
  }, [])
  return notice ? (
    <p role="status" className={rang || mute ? 'st-banner' : undefined}>
      {rang ? 'Une commande vient d’arriver. Choisissez votre nom pour la voir.' : mute ? 'La tablette ne sonne plus pour les nouvelles commandes. Choisissez votre nom pour rétablir l’alerte.' : ''}
    </p>
  ) : null
}
