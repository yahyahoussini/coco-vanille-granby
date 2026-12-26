import Link from 'next/link'
import { studioPage } from '@/lib/studio/guard'
import { ActionForm } from '@/components/studio/ActionForm'
import { Flash } from '@/components/studio/Flash'
import { SITE_CODES } from '@/lib/site-codes'

export const metadata = { title: 'Google, Pinterest et Meta · Coco Studio' }

const BACK = '/plus/plateformes/'

// Plus › Google, Pinterest et Meta: one box per service, for the tag or the code it gives to prove the site is the shop's.
export default async function Plateformes({ searchParams }) {
  const ctx = await studioPage('plateformes')
  const codes = await ctx.payload.findGlobal({ slug: 'site-codes', depth: 0, ...ctx.as })
  return (
    <>
      <p>
        <Link href="/plus/">‹ Plus</Link>
      </p>
      <div className="st-head">
        <h1>Google, Pinterest et Meta</h1>
      </div>
      <Flash ctx={ctx} searchParams={searchParams} back={BACK} />
      <section aria-labelledby="codes">
        <h2 id="codes">Prouver que le site est à vous</h2>
        <p className="st-lead">Ces services donnent une balise ou un code. Collez-le ici, tel quel : il s’ajoute à toutes les pages du site. Retournez ensuite chez eux et touchez « Valider ».</p>
        <ActionForm type="settings.siteCodes" back={BACK} needsNetwork className="card">
          {SITE_CODES.map((c) => (
            <div className="field" key={c.key}>
              <label htmlFor={`code-${c.key}`}>{c.label}</label>
              <input id={`code-${c.key}`} name={c.key} type="text" defaultValue={codes?.[c.key] || ''} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby={`aide-${c.key}`} />
              <span className="hint" id={`aide-${c.key}`}>
                {codes?.[c.key] ? 'En place sur le site. Videz la case pour l’enlever. ' : ''}
                {c.how}
              </span>
            </div>
          ))}
          <button className="btn" type="submit">
            Enregistrer les codes
          </button>
        </ActionForm>
      </section>
    </>
  )
}
