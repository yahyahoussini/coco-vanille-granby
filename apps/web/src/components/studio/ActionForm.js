'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { act } from './outbox'
import { snack } from './Snackbar'
import { saveDraft, restoreDraft, isDirty } from './draft'
import { needsStepUp } from '@/lib/studio/roles'

// A Studio tap as a real HTML form: without JavaScript it posts to /svc/action and the screen comes back with
// a notice and « Annuler »; with JavaScript it goes through the outbox, shows the snackbar at once and refreshes.
export function ActionForm({ type, fields = {}, back = '/', pending = null, className = '', children, needsNetwork = false, resetOnDone = false, ...rest }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [queued, setQueued] = useState(false)
  const [restored, setRestored] = useState(null)
  const formRef = useRef(null)
  const lineRef = useRef(null)

  // Back from the identity check: the form fills itself again and says so. Once, on arrival; the rest is the person's tap.
  useEffect(() => {
    const found = restoreDraft(formRef.current, { type, back, fields })
    // Only when found: the draft is gone after the first read, and React runs this twice in development.
    if (found) setRestored(found)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // « Confirmer d'abord » (ConfirmFirst) is a plain link: whoever typed before tapping it keeps what they typed too.
  useEffect(() => {
    if (!needsStepUp(type)) return
    const onClick = (e) => {
      const form = formRef.current
      if (form && e.target.closest?.('a[href^="/verifier/"]') && isDirty(form.elements)) saveDraft(form, { type, back, fields })
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The form may be far down a long page: the person lands on the line, right above what they typed.
  useEffect(() => {
    if (!restored) return
    lineRef.current?.scrollIntoView({ block: 'start' })
    lineRef.current?.focus({ preventScroll: true })
  }, [restored])

  async function onSubmit(e) {
    e.preventDefault()
    if (busy) return
    setRestored(null)
    const data = new FormData(e.currentTarget)
    const input = {}
    for (const [k, v] of data.entries()) {
      if (k === 'type' || k === 'back') continue
      const key = k.endsWith('[]') ? k.slice(0, -2) : k
      if (k.endsWith('[]')) (input[key] ||= []).push(v)
      else input[key] = v
    }
    if (needsNetwork && navigator.onLine === false) {
      snack({ message: 'Cette action a besoin du réseau. Rien n’a été envoyé.', tone: 'bad' })
      return
    }
    setBusy(true)
    if (pending) snack({ message: pending })
    const r = await act(type, input)
    setBusy(false)
    if (r.code === 'step_up') {
      // The check is a page of its own: what was typed is written down first, or it would be gone without a word.
      saveDraft(formRef.current, { type, back, fields })
      return router.push(`/verifier/?retour=${encodeURIComponent(back)}`)
    }
    if (r.code === 'login') return router.push(`/connexion/?retour=${encodeURIComponent(back)}`)
    snack({ message: r.ok ? r.message : `Pas appliqué : ${r.message}`, tone: r.ok ? 'ok' : 'bad', undo: r.undo || null, link: r.data?.link || null })
    // A menu or a « new » form starts over once done: its old choice must not be sent twice by a second tap.
    if (r.ok && resetOnDone) formRef.current?.reset()
    // Kept in the outbox: show it here; the screen refreshes once the outbox is empty again (ClientBoot).
    if (r.queued) return setQueued(true)
    if (r.ok && r.data?.redirect) router.push(r.data.redirect)
    else router.refresh()
  }

  return (
    <form ref={formRef} method="post" action="/svc/action/" onSubmit={onSubmit} className={className} aria-busy={busy || undefined} {...rest}>
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="back" value={back} />
      {Object.entries(fields).map(([k, v]) =>
        Array.isArray(v) ? v.map((x) => <input key={`${k}-${x}`} type="hidden" name={`${k}[]`} value={x} />) : <input key={k} type="hidden" name={k} value={v ?? ''} />,
      )}
      {restored && (
        <p ref={lineRef} className="draft-line" data-tone={restored.tone} role="status" tabIndex={-1}>
          {restored.text}
        </p>
      )}
      {children}
      {queued && (
        <span className="tag" data-tone="warn" role="status">
          <span aria-hidden="true">◐</span> En attente du réseau
        </span>
      )}
    </form>
  )
}
