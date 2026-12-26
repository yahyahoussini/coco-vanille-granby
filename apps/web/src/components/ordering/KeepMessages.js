'use client'
import { useEffect, useRef } from 'react'

// A message or a quantity changed and not saved yet goes along with the customer's next tap on the page: « Retirer »,
// another day (enhancement only: « Mettre à jour », « Enregistrer le message » and « Continuer » carry it by themselves).
// The box is its address, so a link to this box opens again at the new one.
export function KeepMessages({ form }) {
  const ref = useRef(null)
  useEffect(() => {
    const page = ref.current?.closest('.box')
    const next = document.getElementById(form)
    if (!page || !next) return undefined
    const typed = () => [...next.elements].filter((el) => /^(message|qty)-\d+$/.test(el.name))
    const changed = () => typed().some((el) => el.value !== el.defaultValue)
    const onFormData = (e) => {
      if (e.target !== next) for (const el of typed()) e.formData.set(el.name, el.value)
    }
    const onClick = async (e) => {
      const link = e.target.closest('a[href]')
      if (!link || link.pathname !== window.location.pathname || e.button || e.metaKey || e.ctrlKey || e.shiftKey || !changed()) return
      e.preventDefault()
      const to = new URL(link.href)
      try {
        const body = new FormData(next)
        body.set('action', 'messages')
        const res = await fetch(next.getAttribute('action'), { method: 'POST', body })
        if (res.ok) to.pathname = new URL(res.url).pathname
      } catch {
        // No network: the link opens as it is.
      }
      window.location.assign(to)
    }
    page.addEventListener('formdata', onFormData)
    page.addEventListener('click', onClick)
    return () => {
      page.removeEventListener('formdata', onFormData)
      page.removeEventListener('click', onClick)
    }
  }, [form])
  return <span ref={ref} hidden />
}
