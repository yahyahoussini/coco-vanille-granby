'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { wireOutbox } from './outbox'
import { pruneDrafts } from './draft'

const IDLE_MS = 30 * 60 * 1000

// Enhancements for the whole Studio: the offline outbox, the service worker (shell only), and on the shop's
// shared tablet « Qui utilise la tablette? » after 30 minutes without a touch (16 §3.0).
export function ClientBoot({ shared = false, person = '' }) {
  const router = useRouter()
  useEffect(() => pruneDrafts(person), [person])

  // /boutique/#reservation and the like point inside folded panels: open them. Not every browser does it by itself (Safari on
  // iPhone is the one that matters here). Without JavaScript the page still lands on the panel's title, one tap away.
  const path = usePathname()
  useEffect(() => {
    const openTarget = () => {
      let id = window.location.hash.slice(1)
      try {
        id = decodeURIComponent(id)
      } catch {
        // A hand-typed % in the address: no such place anyway.
      }
      const target = id && document.getElementById(id)
      if (!target) return
      for (let d = target.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true
      target.scrollIntoView({ block: 'start' })
    }
    openTarget()
    window.addEventListener('hashchange', openTarget)
    return () => window.removeEventListener('hashchange', openTarget)
  }, [path])

  useEffect(() => {
    let waiting = 0
    const onOutbox = (e) => {
      const n = e.detail?.count || 0
      if (waiting > 0 && n === 0) router.refresh()
      waiting = n
    }
    window.addEventListener('studio:outbox', onOutbox)
    return () => window.removeEventListener('studio:outbox', onOutbox)
  }, [router])

  useEffect(() => {
    wireOutbox()
    if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
  }, [])

  useEffect(() => {
    if (!shared) return
    let timer
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(() => router.push('/qui/'), IDLE_MS)
    }
    const events = ['pointerdown', 'keydown', 'touchstart']
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    reset()
    return () => {
      clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, reset))
    }
  }, [shared, router])
  return null
}
