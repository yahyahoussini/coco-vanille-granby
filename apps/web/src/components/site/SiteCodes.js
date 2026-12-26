import { getSiteCodes } from '@/lib/data'
import { siteCodeTags } from '@/lib/site-codes'

// The tags that prove to Google, Pinterest, Meta and Bing that the site is the shop's, in the <head> of every public
// page: the codes pasted in Studio › Plus › Google, Pinterest et Meta. Nothing when there is none.
export async function SiteCodes() {
  return siteCodeTags(await getSiteCodes()).map((t) => <meta key={t.name} name={t.name} content={t.content} />)
}
