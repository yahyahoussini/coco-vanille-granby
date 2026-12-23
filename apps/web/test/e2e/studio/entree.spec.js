// The way in: the login screen and the identity check. Then « Réglages techniques » (Payload's admin) in plain French: what the
// owner no longer sees, and that the agency still has all of it. Needs the demo seeds (see auth.spec.js).
import { test, expect } from '@playwright/test'
import { OWNER, AGENCY, LEA, login, sql } from './support.js'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
const device = (page) => page.locator('input[name="appareil"]:checked')

test.describe('login', () => {
  test('email, password and the button first; the device under it; the rest folded', async ({ page }) => {
    await page.goto('/connexion/')
    const order = await page.locator('main form').first().locator('label, button, legend').allInnerTexts()
    expect(order.slice(0, 4)).toEqual(['Courriel', 'Mot de passe', 'Se connecter', 'Cet appareil'])
    // Folded: visible only once opened.
    await expect(page.locator('#code')).toBeHidden()
    await page.getByText('Autres façons de se connecter').click()
    await expect(page.locator('#code')).toBeVisible()
    await expect(page.locator('main')).toContainText('Mot de passe oublié? Équipe : demandez à la propriétaire. Propriétaire : appelez l’agence.')
  })

  test('the device starts from the browser, never on the shared tablet, and a device already remembered wins', async ({ browser, page, baseURL }) => {
    await page.goto('/connexion/')
    await expect(device(page)).toHaveAttribute('value', 'ordinateur')
    for (const [userAgent, kind] of [[IPHONE, 'telephone'], [IPAD, 'ordinateur']]) {
      const context = await browser.newContext({ baseURL, userAgent })
      const other = await context.newPage()
      await other.goto('/connexion/')
      await expect(device(other)).toHaveAttribute('value', kind)
      await context.close()
    }
    // The three pills are there for whoever needs another one, the PIN note only for the tablet.
    await expect(page.locator('input[name="appareil"]')).toHaveCount(3)
    await expect(page.locator('.st-appareil-nip')).toBeHidden()
    await page.locator('input[name="appareil"][value="tablette"]').check({ force: true })
    await expect(page.locator('.st-appareil-nip')).toBeVisible()

    await login(page, LEA, 'tablette')
    await page.context().clearCookies({ name: 'payload-token' })
    await page.goto('/connexion/')
    await expect(device(page)).toHaveAttribute('value', 'tablette')
    await expect(page.locator('.st-appareil-nip')).toBeVisible()
  })

  test('a wrong backup code comes back with the panel open', async ({ page }) => {
    await page.goto('/connexion/?erreur=code')
    await expect(page.locator('.error-summary')).toContainText('Code de secours incorrect')
    await expect(page.locator('#code')).toBeVisible()
  })
})

test.describe('identity check', () => {
  test('says why, that what was typed is kept, and what comes next', async ({ page }) => {
    await login(page, OWNER)
    await page.goto('/verifier/?retour=/plus/produits/')
    await expect(page.locator('h1')).toHaveText('Confirmer que c’est vous')
    const screen = page.locator('main')
    await expect(screen).toContainText('Studio vérifie qui fait le changement')
    await expect(screen).toContainText('Ce que vous avez tapé est gardé')
    await expect(screen).toContainText('5 minutes')
    // From a link, nothing was typed: it says where it goes instead.
    await page.goto('/verifier/?retour=/admin/account')
    await expect(screen).toContainText('vous arrivez à la page demandée')
    await expect(screen).not.toContainText('Ce que vous avez tapé')
    await expect(page.getByRole('link', { name: 'Retour', exact: true })).toHaveAttribute('href', '/plus/reglages/')
  })
})

test.describe('computer layout', () => {
  test('from 60rem the tab bar is a left rail beside a wide column; on a tablet it stays at the bottom', async ({ page }) => {
    await login(page, OWNER)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/plus/')
    const rail = await page.locator('.st-tabs').boundingBox()
    const main = await page.locator('.st-main').boundingBox()
    expect(rail.x).toBe(0)
    expect(rail.height).toBe(900)
    expect(main.x).toBeGreaterThanOrEqual(rail.width)
    expect(main.width).toBeGreaterThan(1000)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

    await page.setViewportSize({ width: 820, height: 1180 })
    const bar = await page.locator('.st-tabs').boundingBox()
    expect(bar.width).toBe(820)
    expect(bar.y + bar.height).toBe(1180)
  })
})

test.describe('Réglages techniques', () => {
  const menu = (page) => page.locator('.nav').first()
  const TECHNICAL_FIELDS = ['#field-key', '#field-tier', '#field-condition', '#field-h1', '#field-answer']

  // A page's form on screen. By field id: the list has the same words in its hidden column picker.
  async function openFirstPage(page) {
    const [first] = await sql('select id from pages order by id limit 1')
    await page.goto(`/admin/collections/pages/${first.id}`)
    await expect(page.locator('#field-title')).toBeVisible()
  }

  test('the owner: a short menu in French, technical fields gone, a way back to Studio', async ({ page }) => {
    await login(page, OWNER)
    await page.goto('/admin')
    const nav = await menu(page).locator('a').allInnerTexts()
    for (const word of ['Pages', 'Médias', 'Journal', 'Équipe', 'Registre des changements', 'Nom et adresse de la boutique', 'Boutique et heures']) expect(nav).toContain(word)
    for (const word of ['Produits', 'Commandes', 'Demandes de gâteaux', 'Avis', 'Catégories', 'Allergènes', 'Saisons', 'Redirections', 'Ce qu’on peut préparer', 'Textos et courriels envoyés', 'Photos des demandes']) expect(nav).not.toContain(word)
    await expect(page.getByRole('link', { name: '‹ Retour à Studio' }).first()).toHaveAttribute('href', '/')

    // A page: what it says, not how it is wired.
    await openFirstPage(page)
    for (const field of TECHNICAL_FIELDS) await expect(page.locator(field)).toBeHidden()

    // A new page cannot be saved without its code: there, the code shows.
    await page.goto('/admin/collections/pages/create')
    await expect(page.locator('#field-key')).toBeVisible()

    // Off the menu is off the screen: the address does not open it either.
    const res = await page.goto('/admin/collections/products')
    expect(res.status()).toBe(404)
  })

  test('the owner’s own account: name, email, password; no role, no « actif », no « peut fermer »', async ({ page }) => {
    await login(page, OWNER)
    await page.goto('/admin/account')
    await expect(page.getByLabel('Nom')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Changer le mot de passe' })).toBeVisible()
    for (const label of ['Rôle', 'Compte actif', 'Peut fermer la boutique', 'Langue de l’écran']) await expect(page.getByText(label)).toHaveCount(0)
    await expect(page.locator('.payload-settings')).toBeHidden()

    // Someone else's record keeps them, the owner decides these for the team.
    const [lea] = await sql('select id from users where email = $1', [LEA.email])
    await page.goto(`/admin/collections/users/${lea.id}`)
    await expect(page.getByText('Rôle').first()).toBeVisible()
    await expect(page.getByText('Compte actif').first()).toBeVisible()
    await expect(page.getByText('Peut fermer la boutique').first()).toBeVisible()
  })

  test('the agency keeps every technical screen and field', async ({ page }) => {
    await login(page, AGENCY, 'ordinateur')
    await page.goto('/admin')
    const nav = await menu(page).locator('a').allInnerTexts()
    for (const word of ['Pages', 'Médias', 'Produits', 'Commandes', 'Avis', 'Catégories', 'Allergènes', 'Saisons', 'Redirections', 'Ce qu’on peut préparer']) expect(nav).toContain(word)

    await openFirstPage(page)
    for (const field of TECHNICAL_FIELDS) await expect(page.locator(field)).toBeVisible()

    await page.goto('/admin/account')
    await expect(page.getByText('Rôle').first()).toBeVisible()
  })

  test('a browser asking for English still gets French', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, locale: 'en-US' })
    const page = await context.newPage()
    await login(page, OWNER)
    await page.goto('/admin/account')
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    await expect(page.getByRole('button', { name: 'Changer le mot de passe' })).toBeVisible()
    await context.close()
  })
})
