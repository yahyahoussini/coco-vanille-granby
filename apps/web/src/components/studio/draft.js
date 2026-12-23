'use client'

// Typed work survives the identity check. The server answers `step_up` only after the person pressed the button, and the
// check is a page of its own: without this a price typed before it came back as the old price with no word, and the person
// believed it was saved. So the form writes what was typed down in this tab (sessionStorage, gone with the tab), and once back
// fills itself again and says so. It never sends anything by itself: the server's check and the person's tap stay as they are.

const PREFIX = 'studio-brouillon:'

// An hour to find a password is plenty; after that the person has moved on, and an old price must not come back on its own.
const MAX_AGE_MS = 60 * 60 * 1000

// Never written down, not even for a minute: what proves who someone is, what opens a till or a Stripe account.
const NEVER = new Set(['secret', 'publishable', 'pin', 'code'])
// A person's own statement (« J'ai vérifié la recette »): that person ticks it again, a saved tick must not say it for them.
const TICK_AGAIN = new Set(['confirm'])

const AGAIN_WORDS = { pin: 'retapez le NIP', secret: 'collez de nouveau les clés', publishable: 'collez de nouveau les clés', code: 'retapez le code', confirm: 'cochez de nouveau « J’ai vérifié »' }

const keyOf = (type, back) => `${PREFIX}${type}:${back}`
const isBox = (el) => el.type === 'checkbox' || el.type === 'radio'
const notKept = (el) => el.type === 'password' || NEVER.has(el.name) || TICK_AGAIN.has(el.name)

// The fields a person can change, in the form's order. Hidden inputs come from the server and come back with the page.
export const fieldsOf = (elements) => [...elements].filter((el) => el.name && !['hidden', 'file', 'submit', 'button', 'reset'].includes(el.type))

// Typed or changed since the page came, as the browser sees it.
const changed = (el) => (isBox(el) ? el.checked !== el.defaultChecked : el.options ? [...el.options].some((o) => o.selected !== o.defaultSelected) : el.value !== el.defaultValue)
export const isDirty = (elements) => fieldsOf(elements).some(changed)

// One [name, value] per field, in order (several fields share a name: `price[]`, a group of radios); null for what is not kept.
export function readFields(elements) {
  const values = []
  const again = []
  for (const el of fieldsOf(elements)) {
    if (notKept(el)) {
      if (isBox(el) ? el.checked : el.value) again.push(el.name)
      values.push([el.name, null])
    } else {
      values.push([el.name, isBox(el) ? el.checked : el.value])
    }
  }
  return { values, again: [...new Set(again)] }
}

// True when the values were written back. A form that changed in the meantime (a format added on another phone) gets
// nothing: `price[]` by position could land a price on the wrong format, which is worse than typing it again.
export function writeFields(elements, values) {
  const els = fieldsOf(elements)
  if (els.length !== values.length || els.some((el, i) => el.name !== values[i][0])) return false
  els.forEach((el, i) => {
    const v = values[i][1]
    if (v === null || el.disabled) return
    if (isBox(el)) el.checked = v
    else el.value = v
  })
  return true
}

// The one line over the form. It names the button on the screen when it is not an « Enregistrer… »: nobody should look for
// a word that is not there.
export function draftLine({ confirmed, kept, again = [], button = 'Enregistrer' }) {
  if (!confirmed) return kept ? 'Rien n’est enregistré : il reste à confirmer que c’est vous. Vos changements sont encore là.' : null
  const press = /^Enregistrer/.test(button) ? 'appuyez sur Enregistrer' : `appuyez sur « ${button} »`
  const todo = [...new Set(again.map((a) => AGAIN_WORDS[a] || 'retapez ce qui manque'))].join(', ')
  const asked = todo && `${todo[0].toUpperCase()}${todo.slice(1)}, puis ${press}.`
  if (kept) return asked ? `C’est confirmé. Vos changements sont encore là. ${asked}` : `C’est confirmé. Vos changements sont encore là : ${press}.`
  if (asked) return `C’est confirmé. ${asked}`
  return `C’est confirmé. Rien n’est encore changé : ${press.replace('appuyez', 'appuyez de nouveau')}.`
}

// Who is signed in and whether the check holds, as the server said it in the shell ((app)/layout.js).
const shellOf = (form) => form.closest('[data-personne]')?.dataset || {}

export function saveDraft(form, { type, back, fields }) {
  const { values, again } = readFields(form.elements)
  try {
    sessionStorage.setItem(keyOf(type, back), JSON.stringify({ fields: JSON.stringify(fields), person: shellOf(form).personne ?? '', at: Date.now(), values, again }))
  } catch {
    // Storage full or blocked: the check goes on, as it did before drafts existed.
  }
}

// Back on the page: refills, opens the panels around the form, and returns the line to show (null when there is no draft).
export function restoreDraft(form, { type, back, fields }) {
  if (!form) return null
  let draft
  try {
    const key = keyOf(type, back)
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    draft = JSON.parse(raw)
    // Another row's form for the same action (a NIP per person): that row takes it.
    if (draft.fields !== JSON.stringify(fields)) return null
    sessionStorage.removeItem(key)
  } catch {
    return null
  }
  // On the shared tablet the next person never sees what the last one typed.
  const shell = shellOf(form)
  if (draft.person !== (shell.personne ?? '') || Date.now() - draft.at > MAX_AGE_MS) return null
  const kept = draft.values.some(([, v]) => v !== null)
  const confirmed = shell.verifie === 'oui'
  const fitted = writeFields(form.elements, draft.values)
  // Nothing to say after turning back from the check with nothing typed: the screen is as it was.
  const text = fitted
    ? draftLine({ confirmed, kept, again: draft.again, button: form.querySelector('button[type="submit"]')?.textContent?.trim() || undefined })
    : 'Ce formulaire a changé entre-temps : vos changements n’ont pas été gardés. Vérifiez-le, puis refaites-les.'
  if (!text) return null
  // Listeners of the form (the save bar) learn it changed, as if it had been typed.
  if (fitted) form.dispatchEvent(new Event('input', { bubbles: true }))
  for (let d = form.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true
  return { text, tone: fitted && confirmed ? 'ok' : 'warn' }
}

// Called when the shell mounts: what the last person typed on this tablet goes as soon as someone else is on it.
export function pruneDrafts(person) {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (!key.startsWith(PREFIX)) continue
      const d = JSON.parse(sessionStorage.getItem(key))
      if (d.person !== String(person) || Date.now() - d.at > MAX_AGE_MS) sessionStorage.removeItem(key)
    }
  } catch {
    // Nothing to do without storage.
  }
}
