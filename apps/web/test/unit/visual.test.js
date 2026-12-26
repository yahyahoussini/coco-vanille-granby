// The visual layer (styles/visual.css, site/question-icon.js, site/SizeCake.js): pure rules, no browser.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { questionIcon } from '../../src/components/site/question-icon.js'
import { nextProducts, sizeScale, mostServings } from '../../src/components/site/offer.js'

const read = (path) => readFileSync(fileURLToPath(new URL(`../../src/${path}`, import.meta.url)), 'utf8').replace(/\r\n/g, '\n')
// The stylesheets every public page loads, as a layout imports them; then all the public ones (Studio has its own page).
const loadedBy = (site) => [...read(`app/(${site})/layout.js`).matchAll(/import '@\/(styles\/[\w-]+\.css)'/g)].map((m) => m[1])
const SHEETS = readdirSync(fileURLToPath(new URL('../../src/styles', import.meta.url))).filter((f) => f.endsWith('.css') && f !== 'studio.css').map((f) => `styles/${f}`)

// The text of the block that starts at `from` (the index of its « { »), braces counted.
const blockAt = (css, from) => {
  let depth = 0
  for (let i = from; i < css.length; i++) {
    if (css[i] === '{') depth++
    else if (css[i] === '}' && --depth === 0) return css.slice(from, i + 1)
  }
  return css.slice(from)
}
const without = (css, head) => {
  let out = css
  for (let at = out.search(head); at >= 0; at = out.search(head)) {
    const open = out.indexOf('{', at)
    out = out.slice(0, at) + out.slice(open + blockAt(out, open).length)
  }
  return out
}

describe('animations', () => {
  test('the three languages load the same stylesheets, the visual layer last', () => {
    const loaded = loadedBy('site-fr')
    assert.ok(loaded.includes('styles/site.css') && loaded.includes('styles/motion.css'))
    assert.equal(loaded.at(-1), 'styles/visual.css')
    for (const site of ['site-en', 'site-es']) assert.deepEqual(loadedBy(site), loaded)
  })

  // A second @keyframes with the same name silently replaces the first one, in every page.
  test('no animation name is defined twice', () => {
    const seen = new Map()
    for (const sheet of SHEETS) for (const [, name] of read(sheet).matchAll(/@keyframes\s+([\w-]+)/g)) seen.set(name, [...(seen.get(name) || []), sheet])
    assert.deepEqual([...seen].filter(([, sheets]) => sheets.length > 1), [])
  })

  test('every animation used is defined', () => {
    const all = SHEETS.map(read).join('\n')
    const defined = new Set([...all.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]))
    const used = [...all.matchAll(/animation(?:-name)?:\s*([^;]+);/g)].flatMap((m) => m[1].match(/\bcv-[\w-]+/g) || [])
    assert.ok(used.length > 40)
    assert.deepEqual([...new Set(used)].filter((name) => !defined.has(name)), [])
  })

  test('nothing follows the scroll when the visitor asks for less motion', () => {
    const rest = without(read('styles/visual.css'), /@media \(prefers-reduced-motion: no-preference\)/).replace(/@supports[^{]*{/g, '{')
    assert.doesNotMatch(rest, /animation-timeline:/)
    assert.doesNotMatch(rest, /position:\s*sticky/)
  })
})

describe('question icons', () => {
  test('the drawing follows the subject, in French and in English', () => {
    for (const [text, name] of [
      ['Quelles sont les heures d’ouverture?', 'clock'],
      ['Où se stationner près de la boutique?', 'parking'],
      ['Where can I park near the shop?', 'parking'],
      ['Combien coûte un gâteau d’anniversaire?', 'tag'],
      ['Avez-vous des produits sans gluten ou sans noix?', 'leaf'],
    ])
      assert.equal(questionIcon(text), name, text)
  })

  test('every drawing exists, and an unknown subject gets the question mark', () => {
    const icons = read('components/site/Icon.js')
    const names = new Set([...read('components/site/question-icon.js').matchAll(/'([a-z][\w-]*)'/g)].map((m) => m[1]))
    assert.ok(names.size > 8)
    for (const name of names) assert.match(icons, new RegExp(`(^|[\\s{,])'?${name}'?:`, 'm'), name)
    assert.equal(questionIcon('Xyz?'), 'help')
    assert.equal(questionIcon(undefined), 'help')
  })
})

describe('sizes as drawings', () => {
  const sizes = [6, 8, 10, 12].map((n) => ({ label: `${n} personnes`, portionsMin: n }))

  test('the surface follows the servings: a cake for 6 has half the surface of a cake for 12', () => {
    const most = mostServings(sizes)
    assert.equal(most, 12)
    assert.equal(sizeScale(sizes[3], most), 1)
    assert.equal((sizeScale(sizes[0], most) ** 2).toFixed(2), '0.50')
    const all = sizes.map((v) => sizeScale(v, most))
    assert.deepEqual(all, [...all].sort((a, b) => a - b))
  })

  test('a size without its servings is drawn whole; a very small one stays readable', () => {
    assert.equal(sizeScale({ label: 'Format unique' }, 12), 1)
    assert.equal(sizeScale({ portionsMin: 1 }, 40), 0.5)
    assert.equal(mostServings([]), 0)
  })
})

describe('« À goûter aussi »', () => {
  const list = [1, 2, 3, 4, 5].map((id) => ({ id }))
  const ids = (products) => products.map((p) => p.id)

  test('the next products of the list, then the first ones, never the product itself', () => {
    assert.deepEqual(ids(nextProducts({ id: 4 }, list, 3)), [5, 1, 2])
    assert.deepEqual(ids(nextProducts({ id: 1 }, list, 8)), [2, 3, 4, 5])
    assert.deepEqual(nextProducts({ id: 1 }, [{ id: 1 }]), [])
  })

  test('every product is reached from others as often as the rest', () => {
    const reached = list.flatMap((p) => ids(nextProducts(p, list, 2)))
    for (const { id } of list) assert.equal(reached.filter((x) => x === id).length, 2)
  })
})
