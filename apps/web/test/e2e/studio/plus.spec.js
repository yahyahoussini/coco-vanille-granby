// Cette semaine, Plus › Produits (price behind a step-up, human allergen check), Noter une question, Agence.
// Needs the demo seeds (see auth.spec.js).
import { test, expect } from '@playwright/test'
import { PUBLIC_URL } from '../support/site.js'
import { OWNER, MARC, AGENCY, LEA, login, sql, hydrated, stepUp } from './support.js'

test.describe.configure({ mode: 'serial' })

// The allergen test checks the Baguette's list as a person would. Undo it afterwards: a list checked by a test must
// never reach the public /allergenes/ table, the screenshots or a deploy (allergens are owner facts, 07 A-1). The
// saved versions too: the next save (a seed) starts from the latest version and would bring the check back.
test.afterAll(async () => {
  const baguette = `select _parent_id from products_locales where _locale = 'fr' and slug = 'baguette'`
  const versions = `select id from _products_v where parent_id in (${baguette})`
  await sql(`delete from products_rels where path in ('allergens', 'mayContain') and parent_id in (${baguette})`)
  await sql(`update products set allergens_verified_by_id = null, allergens_verified_at = null where id in (${baguette})`)
  await sql(`delete from _products_v_rels where path in ('version.allergens', 'version.mayContain') and parent_id in (${versions})`)
  await sql(`update _products_v set version_allergens_verified_by_id = null, version_allergens_verified_at = null where parent_id in (${baguette})`)
})

test('Cette semaine: 5 numbers, at most 3 cards, the Système tile', async ({ page }) => {
  await login(page, OWNER)
  await page.goto('/semaine/')
  await expect(page.locator('.numbers li')).toHaveCount(5)
  expect(await page.locator('section[aria-labelledby="actions-semaine"] .card').count()).toBeLessThanOrEqual(3)
  await expect(page.locator('.st-banner')).toContainText(/Système|textos/)
  // The owner's words: no tool names, no presence score yet, no email that does not leave.
  const screen = await page.locator('main').innerText()
  for (const word of ['GA4', 'rank-first', 'Score de présence', 'courriel du lundi']) expect(screen).not.toContain(word)
})

test('Google, Pinterest et Meta: a pasted tag goes on the pages, a wrong one is refused, « Annuler » takes it back', async ({ page, request }) => {
  const [before] = await sql('select google, pinterest, meta, bing from site_codes limit 1')
  const tag = async () => (/<meta name="p:domain_verify" content="([^"]*)"/.exec(await (await request.get(`${PUBLIC_URL}/`)).text()) || [])[1] || null
  await login(page, OWNER)
  await stepUp(page)
  await page.goto('/plus/plateformes/')
  await hydrated(page)
  const box = page.getByLabel('Pinterest')
  await box.fill('pinterest-site-verification=0123456789abcdef')
  await page.getByRole('button', { name: 'Enregistrer les codes' }).click()
  await expect(page.locator('body')).toContainText('dans les réglages du domaine')
  const code = 'e2e0123456789abcdef0123456789abc'
  await box.fill(`<meta name="p:domain_verify" content="${code}"/>`)
  await page.getByRole('button', { name: 'Enregistrer les codes' }).click()
  await expect(page.locator('.st-snack')).toContainText('le code est sur toutes les pages du site')
  await expect.poll(tag, { timeout: 20_000 }).toBe(code)
  await page.locator('.st-snack').getByRole('button', { name: 'Annuler' }).click()
  await expect.poll(async () => (await sql('select pinterest from site_codes limit 1'))[0].pinterest).toBe(before?.pinterest ?? null)
  await expect.poll(tag, { timeout: 20_000 }).toBe(before?.pinterest ?? null)
})

// The Paris-Brest's price in the database, and a price that is not it: a test that types the same price proves nothing.
const parisBrest = async () => (await sql(`select price_cents::int as cents from products_variants where _parent_id in (select _parent_id from products_locales where slug = 'paris-brest') order by _order limit 1`))[0].cents
const anotherPrice = (cents) => (cents === 725 ? '7,35' : '7,25')

const openParisBrest = async (page) => {
  await page.goto('/plus/produits/')
  await page.getByRole('link', { name: /Paris-Brest/ }).click()
  await expect(page.locator('h1')).toHaveText('Paris-Brest')
  await hydrated(page)
}

const typePrice = async (page, price) => {
  await page.locator('summary', { hasText: 'Changer les formats et les prix' }).click()
  await page.getByLabel('Prix, avant taxes').first().fill(price)
}

test('price change: the check comes after the tap, the typed price comes back unsaved, one more tap saves it', async ({ page }) => {
  await login(page, MARC)
  await openParisBrest(page)
  const before = await parisBrest()
  const typed = anotherPrice(before)
  await typePrice(page, typed)
  await page.getByRole('button', { name: 'Enregistrer les formats et les prix' }).click()
  await expect(page).toHaveURL(/\/verifier\//)
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).toContain(typed)
  await page.getByLabel(/Mot de passe/).fill(MARC.password)
  await page.getByRole('button', { name: 'Confirmer', exact: true }).click()
  await expect(page.locator('h1')).toHaveText('Paris-Brest')
  // Back on the product: the panel is open, the line is in view, the price is the typed one, and nothing left by itself.
  const line = page.locator('.draft-line')
  await expect(line).toHaveText('C’est confirmé. Vos changements sont encore là : appuyez sur Enregistrer.')
  await expect(line).toBeInViewport()
  await expect(page.getByLabel('Prix, avant taxes').first()).toHaveValue(typed)
  expect(await parisBrest()).toBe(before)
  await page.getByRole('button', { name: 'Enregistrer les formats et les prix' }).click()
  await expect(page.locator('.st-snack')).toContainText('formats et prix enregistrés')
  await expect(page.getByText(`${typed} $`).first()).toBeVisible()
  expect(await parisBrest()).not.toBe(before)
  const rows = await sql(`select action from audit_log where action = 'product.formats' order by id desc limit 1`)
  expect(rows.map((r) => r.action)).toEqual(['product.formats'])
  // Used once: it does not come back.
  await expect(line).toHaveCount(0)
  await page.reload()
  await hydrated(page)
  await expect(line).toHaveCount(0)
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('studio-brouillon')))).toEqual([])
})

test('« Confirmer d’abord » after typing keeps what was typed; turning back from the check says nothing is saved', async ({ page }) => {
  await login(page, MARC)
  await openParisBrest(page)
  const before = await parisBrest()
  const typed = anotherPrice(before)
  await typePrice(page, typed)
  await page.getByRole('link', { name: 'Confirmer d’abord' }).click()
  await expect(page).toHaveURL(/\/verifier\//)
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page.locator('h1')).toHaveText('Paris-Brest')
  await expect(page.locator('.draft-line')).toHaveText(/^Rien n’est enregistré : il reste à confirmer que c’est vous\./)
  await expect(page.getByLabel('Prix, avant taxes').first()).toHaveValue(typed)
  expect(await parisBrest()).toBe(before)
})

test('the next person on the device never gets the last one’s draft', async ({ page }) => {
  await login(page, MARC)
  await openParisBrest(page)
  const before = await parisBrest()
  await typePrice(page, anotherPrice(before))
  await page.getByRole('button', { name: 'Enregistrer les formats et les prix' }).click()
  await expect(page).toHaveURL(/\/verifier\//)
  await page.goto('/plus/reglages/')
  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page).toHaveURL(/\/connexion\//)
  await login(page, OWNER)
  await openParisBrest(page)
  await expect(page.locator('.draft-line')).toHaveCount(0)
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('studio-brouillon')))).toEqual([])
})

test('new staff member: name and role come back after the check, the NIP is never written down and is asked again', async ({ page }) => {
  const name = 'Retour Test (démo)'
  await sql(`delete from users where name = $1`, [name])
  const created = async () => (await sql(`select role from users where name = $1`, [name])).map((r) => r.role)
  try {
    await login(page, OWNER)
    await page.goto('/plus/reglages/')
    await hydrated(page)
    await page.getByText('Ajouter une personne', { exact: true }).click()
    await page.getByLabel('Prénom').fill(name)
    await page.locator('label.choice', { hasText: 'Gérant·e' }).click()
    await page.locator('#new-pin').fill('4321')
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    await expect(page).toHaveURL(/\/verifier\//)
    const stored = await page.evaluate(() => JSON.stringify({ ...sessionStorage }))
    expect(stored).toContain(name)
    expect(stored).not.toContain('4321')
    await page.getByLabel(/Mot de passe/).fill(OWNER.password)
    await page.getByRole('button', { name: 'Confirmer', exact: true }).click()
    await expect(page.locator('h1')).toHaveText('Réglages')
    await expect(page.locator('.draft-line')).toHaveText('C’est confirmé. Vos changements sont encore là. Retapez le NIP, puis appuyez sur « Ajouter ».')
    await expect(page.locator('.draft-line')).toBeInViewport()
    await expect(page.getByLabel('Prénom')).toHaveValue(name)
    await expect(page.locator('input[name="role"][value="gerant"]')).toBeChecked()
    await expect(page.locator('#new-pin')).toHaveValue('')
    expect(await created()).toEqual([])
    await page.locator('#new-pin').fill('4321')
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    await expect(page.locator('.st-snack')).toContainText('peut maintenant choisir son nom')
    expect(await created()).toEqual(['gerant'])
  } finally {
    await sql(`delete from users where name = $1`, [name])
  }
})

test('allergens after the check: what was ticked comes back, « J’ai vérifié » is the person’s to tick again, nothing saved', async ({ page }) => {
  await login(page, OWNER)
  await page.goto('/plus/produits/')
  await page.getByRole('link', { name: /Baguette/ }).click()
  await expect(page.locator('h1')).toHaveText('Baguette')
  await hydrated(page)
  await page.getByLabel('Contient : Blé et triticale').check()
  await page.getByLabel(/J’ai vérifié la recette/).check()
  await page.getByRole('button', { name: 'Enregistrer la vérification' }).click()
  await expect(page).toHaveURL(/\/verifier\//)
  await page.getByLabel(/Mot de passe/).fill(OWNER.password)
  await page.getByRole('button', { name: 'Confirmer', exact: true }).click()
  await expect(page.locator('.draft-line')).toHaveText('C’est confirmé. Vos changements sont encore là. Cochez de nouveau « J’ai vérifié », puis appuyez sur Enregistrer.')
  await expect(page.getByLabel('Contient : Blé et triticale')).toBeChecked()
  await expect(page.getByLabel(/J’ai vérifié la recette/)).not.toBeChecked()
  const [stamp] = await sql(`select allergens_verified_at from products where id in (select _parent_id from products_locales where _locale = 'fr' and slug = 'baguette')`)
  expect(stamp.allergens_verified_at).toBeNull()
})

test('allergens: checked by a person, with a dated stamp', async ({ page }) => {
  await login(page, OWNER)
  await page.goto('/verifier/?retour=/plus/produits/')
  await page.getByLabel(/Mot de passe/).fill(OWNER.password)
  await page.getByRole('button', { name: 'Confirmer', exact: true }).click()
  await page.getByRole('link', { name: /Baguette/ }).click()
  await page.getByLabel('Contient : Blé et triticale').check()
  await page.getByRole('button', { name: 'Enregistrer la vérification' }).click()
  // The « J'ai vérifié » box is required: nothing is saved without it.
  expect(await page.getByLabel(/J’ai vérifié la recette/).evaluate((el) => el.validity.valueMissing)).toBe(true)
  await page.getByLabel(/J’ai vérifié la recette/).check()
  await page.getByRole('button', { name: 'Enregistrer la vérification' }).click()
  await expect(page.locator('.st-snack')).toContainText('vérifiés le')
  await expect(page.getByText(/^Vérifié le .+ par /)).toBeVisible()
})

test('Plus: grouped by what the owner is there to do; Aide says where to start, how, and who to ask', async ({ page }) => {
  await login(page, OWNER)
  await page.goto('/plus/')
  await expect(page.locator('main h2')).toHaveText(['Tous les jours', 'Ma carte et mon site', 'Argent et chiffres', 'Mon compte', 'Pour l’agence'])
  await expect(page.getByRole('link', { name: /Infos du site à compléter/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Réglages techniques/ })).toBeVisible()
  await expect(page.locator('main')).not.toContainText('modèles de messages')
  await page.getByRole('link', { name: /^Aide/ }).click()
  await expect(page.locator('h1')).toHaveText('Aide')
  await expect(page.locator('section[aria-labelledby="comment-faire"] summary')).toHaveText(['Une commande arrive', 'Une demande de gâteau', 'Changer un prix', 'Un produit est épuisé', 'Fermer un jour ou changer les heures'])
  await page.getByText('Changer un prix', { exact: true }).click()
  await expect(page.getByRole('link', { name: 'Voir les produits' })).toHaveAttribute('href', '/plus/produits/')
  await expect(page.getByRole('heading', { name: 'À qui demander' })).toBeVisible()
})

test('Plus and Aide for the counter: only what they can do', async ({ page }) => {
  await login(page, LEA, 'tablette')
  await page.goto('/plus/')
  await expect(page.locator('main h2')).toHaveText(['Tous les jours', 'Mon compte'])
  await page.goto('/plus/aide/')
  await expect(page.locator('section[aria-labelledby="demarrer"]')).toHaveCount(0)
  await expect(page.locator('section[aria-labelledby="comment-faire"] summary')).toHaveText(['Une commande arrive', 'Un produit est épuisé'])
})

test('Produits: the field narrows the list; a « Ça va… » line before « Retirer de la carte »', async ({ page }) => {
  await login(page, OWNER)
  await page.goto('/plus/produits/')
  await hydrated(page)
  await page.getByLabel('Trouver un produit').fill('PARIS-BREST')
  await expect(page.getByRole('link', { name: /Paris-Brest/ })).toBeVisible()
  await expect(page.locator('#liste-produits > a:visible')).toHaveCount(1)
  await page.getByLabel('Trouver un produit').fill('')
  await expect(page.locator('#liste-produits > a:visible').nth(1)).toBeVisible()
  await page.getByRole('link', { name: /Paris-Brest/ }).click()
  await expect(page.locator('h1')).toHaveText('Paris-Brest')
  await expect(page.locator('form', { has: page.getByRole('button', { name: 'Retirer de la carte' }) })).toContainText(/Ça va l’enlever du site/)
})

test('Réglages: my own password goes through the check to my account', async ({ page }) => {
  await login(page, OWNER)
  await page.goto('/plus/reglages/')
  await page.getByRole('link', { name: 'Changer mon mot de passe' }).click()
  await expect(page).toHaveURL(/\/verifier\//)
  await page.getByLabel(/Mot de passe/).fill(OWNER.password)
  await page.getByRole('button', { name: 'Confirmer', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/account/)
})

test('Réglages: the counter cannot switch tablet mode off; a manager needs a password; a « Ça va… » line before deactivating', async ({ browser }) => {
  const tablet = await browser.newContext({ locale: 'fr-CA', timezoneId: 'America/Toronto' })
  const lea = await tablet.newPage()
  await login(lea, LEA, 'tablette')
  await lea.goto('/plus/reglages/')
  await expect(lea.locator('h1')).toHaveText('Réglages')
  await expect(lea.getByRole('button', { name: 'Enregistrer l’appareil' })).toHaveCount(0)
  await expect(lea.getByRole('link', { name: 'Changer mon mot de passe' })).toHaveCount(0)
  await tablet.close()

  const own = await browser.newContext({ locale: 'fr-CA', timezoneId: 'America/Toronto' })
  const page = await own.newPage()
  await login(page, OWNER)
  await page.goto('/plus/reglages/')
  await expect(page.getByRole('button', { name: 'Enregistrer l’appareil' })).toBeVisible()
  await expect(page.locator('form', { has: page.getByRole('button', { name: 'Désactiver le compte' }) }).first()).toContainText(/Ça va fermer sa session/)
  await page.getByText('Ajouter une personne', { exact: true }).click()
  const hint = page.locator('.if-manager')
  await expect(hint).toBeHidden()
  await page.locator('label.choice', { hasText: 'Gérant·e' }).click()
  await expect(hint).toContainText('donnez-lui-en un')
  await own.close()
})

test('Comptoir has no Produits screen; Noter une question works from the counter', async ({ page }) => {
  await login(page, LEA)
  await page.goto('/plus/produits/')
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/plus/question/')
  await page.getByLabel(/La question/).fill('Avez-vous des gâteaux sans lactose? (démo)')
  await page.getByRole('button', { name: 'Noter la question' }).click()
  await expect(page.locator('.st-snack')).toContainText('Question notée')
})

test('Agence: read-only reports with empty states, no customer names', async ({ page }) => {
  await login(page, AGENCY, 'ordinateur')
  await expect(page.locator('h1')).toHaveText('Agence')
  await expect(page.getByRole('heading', { name: 'Gates' })).toBeVisible()
  await expect(page.getByText(/Aucun rapport de gates/)).toBeVisible()
  await expect(page.getByText(/Pas encore de scoreboard/)).toBeVisible()
  await page.goto('/commandes/')
  await expect(page.getByText(/des chiffres seulement/)).toBeVisible()
  const html = await page.content()
  for (const name of ['Julie', 'Mark S.', 'Camille', '+1514']) expect(html).not.toContain(name)
})
