// Plus › Google, Pinterest et Meta: the codes that prove to these services that the site is the shop's (lib/site-codes.js).
// Saving one gives whoever holds the matching account a say over the domain there: owner and agency, after the identity check.
import { SITE_CODES, readSiteCode } from '../../site-codes.js'
import { sentence } from '../audit.js'
import { refuse } from './util.js'

const WHY = {
  dns: (c) => `${c.label} : ce code-là se met dans les réglages du domaine, pas sur le site. Choisissez plutôt la méthode « balise ».`,
  other: (c, r) => `${c.label} : cette balise vient de ${r.label}. Collez-la dans la case de ${r.label}.`,
  format: (c) => `${c.label} : ce n’est pas un code de ${c.label}. Copiez la balise au complet, telle quelle.`,
}

const pick = (codes) => Object.fromEntries(SITE_CODES.map(({ key }) => [key, codes?.[key] || null]))

export const siteCodeActions = {
  'settings.siteCodes': {
    undoSeconds: 30,
    async run(ctx, input) {
      const before = pick(await ctx.payload.findGlobal({ slug: 'site-codes', depth: 0, ...ctx.as }))
      const after = { ...before }
      for (const c of SITE_CODES) {
        if (input[c.key] === undefined) continue
        const r = readSiteCode(c.key, input[c.key])
        if (r.error) refuse('site_code', WHY[r.error](c, r), 422)
        after[c.key] = r.code
      }
      const changed = SITE_CODES.filter(({ key }) => before[key] !== after[key])
      if (!changed.length) return { entity: 'site-codes', before, after, summary: null, message: 'Rien à changer : ce sont déjà ces codes.', noUndo: true }
      await ctx.payload.updateGlobal({ slug: 'site-codes', data: after, depth: 0, ...ctx.write })
      const added = changed.filter(({ key }) => after[key]).map((c) => c.label)
      return {
        entity: 'site-codes',
        entityId: changed.map((c) => c.key).join(','),
        before,
        after,
        summary: sentence(ctx.user, ctx.device, `a changé le code de validation du site (${changed.map((c) => c.label).join(', ')})`, ctx.now),
        message: added.length ? `Enregistré : le code est sur toutes les pages du site. Retournez chez ${added.join(' et ')} et touchez « Valider ».` : 'Enregistré : le code n’est plus sur le site.',
      }
    },
    async undo(ctx, entry) {
      await ctx.payload.updateGlobal({ slug: 'site-codes', data: pick(entry.before), overrideAccess: true, depth: 0, context: { studioAudited: true } })
      return { message: 'Annulé · les codes d’avant sont revenus.' }
    },
  },
}
