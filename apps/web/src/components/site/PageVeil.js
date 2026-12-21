'use client'
import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

// The logo between two pages (motion.css): a click on a link to another page of the site lays the paper veil from
// the point clicked, with the round logo in its middle (html.cv-leave); once the new page is there, the veil opens
// again around the logo (html.cv-enter). Navigation itself is untouched: Next's links work as before, and the veil
// only covers the wait. Never with reduced motion or under test automation; a navigation that never comes (a link
// that opens nothing, an error) lifts the veil after 2.4 s. A full load or a reload gets the head script's intro.
const LEAVE = 'cv-leave'
const ENTER = 'cv-enter'

function isPageLink(a, event) {
  if (!a || event.defaultPrevented || event.button !== 0) return false
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false
  if (a.target && a.target !== '_self') return false
  if (a.hasAttribute('download') || a.dataset.noVeil !== undefined) return false
  let url
  try {
    url = new URL(a.href, window.location.href)
  } catch {
    return false
  }
  if (url.origin !== window.location.origin) return false
  if (url.pathname === window.location.pathname) return false
  if (/^\/(svc|api|media|studio|admin)\//.test(url.pathname)) return false
  if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return false
  return true
}

export function PageVeil() {
  const pathname = usePathname()
  const first = useRef(true)
  const timers = useRef([])

  useEffect(() => {
    const root = document.documentElement
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (calm || window.navigator.webdriver) return undefined
    const clear = () => {
      timers.current.forEach((id) => window.clearTimeout(id))
      timers.current = []
    }
    const onClick = (event) => {
      const a = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!isPageLink(a, event)) return
      clear()
      root.classList.remove(ENTER, 'cv-intro')
      root.style.setProperty('--veil-x', `${event.clientX || window.innerWidth / 2}px`)
      root.style.setProperty('--veil-y', `${event.clientY || window.innerHeight / 2}px`)
      root.classList.add(LEAVE)
      timers.current.push(window.setTimeout(() => root.classList.remove(LEAVE), 2400))
    }
    // « Ajouter à ma boîte » is a plain POST (catalogue/AddToBox.js): before it leaves, the cake's photo flies to the
    // box button in the header, then the same form is sent as before.
    const onSubmit = (event) => {
      const form = event.target
      if (!(form instanceof HTMLFormElement) || event.defaultPrevented) return
      if (!/\/svc\/boite\/$/.test(new URL(form.action, window.location.href).pathname)) return
      if (form.querySelector('input[name="action"]')?.value !== 'add') return
      const card = form.closest('article, li, .product-page, .product-hero, section') || document
      const img = card.querySelector('img')
      const target = document.querySelector('header a[href*="commander"], header a[href*="order"], header a[href*="boite"]')
      if (!img || !target) return
      const from = img.getBoundingClientRect()
      const to = target.getBoundingClientRect()
      if (!to.width || !from.width) return
      event.preventDefault()
      const fly = img.cloneNode()
      fly.removeAttribute('srcset')
      fly.className = 'cv-fly'
      fly.alt = ''
      const size = Math.min(from.width, from.height, 220)
      Object.assign(fly.style, { left: `${from.left + (from.width - size) / 2}px`, top: `${from.top + (from.height - size) / 2}px`, width: `${size}px`, height: `${size}px`, objectFit: 'contain' })
      document.body.append(fly)
      const dx = to.left + to.width / 2 - (from.left + from.width / 2)
      const dy = to.top + to.height / 2 - (from.top + from.height / 2)
      requestAnimationFrame(() => {
        fly.style.transform = `translate(${dx}px, ${dy}px) scale(0.16) rotate(-18deg)`
        fly.style.opacity = '0.3'
      })
      window.setTimeout(() => {
        fly.remove()
        HTMLFormElement.prototype.submit.call(form)
      }, 420)
    }
    document.addEventListener('click', onClick)
    document.addEventListener('submit', onSubmit)
    return () => {
      document.removeEventListener('click', onClick)
      document.removeEventListener('submit', onSubmit)
      clear()
    }
  }, [])

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const root = document.documentElement
    if (!root.classList.contains(LEAVE)) return
    timers.current.forEach((id) => window.clearTimeout(id))
    timers.current = []
    // Two frames: the new page has painted under the veil before it opens.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        root.classList.remove(LEAVE)
        root.classList.add(ENTER)
        timers.current.push(window.setTimeout(() => root.classList.remove(ENTER), 760))
      }),
    )
  }, [pathname])

  return null
}
