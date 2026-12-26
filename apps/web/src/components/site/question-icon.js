// The small drawing beside a question (Contract.js: Q&A and FAQ), chosen by what the question is about, so a page of
// questions can be scanned without being read. Decoration only (aria-hidden): anything else gets the « ? ».
// The first match wins, so the precise subjects come before the wide ones (« gâteau » is in half of the questions).
// Pure module (no imports) so node --test can load it.
const SUBJECTS = [
  ['leaf', /allerg|gluten|lactose|\bnoix\b|\bnuts?\b|halal|v[ée]gan|nueces|al[ée]rgen/i],
  ['parking', /stationn|se garer|\bpark(?:ing)?\b|aparcar|estacion/i],
  ['clock', /combien de (?:temps|jours)|how long|conserver|\bkeep\b|cong[eé]ler|\bfreeze\b/i],
  ['tag', /combien co[ûu]te|how much/i],
  ['users', /portions?\b|personnes\b|invit[ée]s|convives|servings?\b|guests|\bpeople\b|combien de gens/i],
  ['tag', /\bprix\b|co[ûu]t|combien|acompte|d[ée]p[ôo]t|dollars|cartes?-cadeaux?|gift cards?|\bpayer\b|\bpaie|par carte|\bprices?\b|\bcosts?\b|how much|deposit|\bpay\b|credit card|taxes|pourboire|\btip\b|precio|cu[áa]nto/i],
  ['palette', /ateliers?\b|workshops?|taller/i],
  ['phone', /joindre|appeler|t[ée]l[ée]phone|\breach\b|\bcontact\b|\bcall\b|\bphone\b/i],
  ['globe', /anglais|fran[çc]ais|english|french|langue|language|idioma/i],
  ['pin', /(?:^|\s)où\s|adresse|itin[ée]raire|trajet|se rendre|\bzoo\b|autobus|\bwhere\b|address|get (?:here|there|to)\b|directions|\bbus\b|d[óo]nde/i],
  ['clock', /heures?\b|ouverte?s?\b|\bquand\b|d[ée]lai|d’avance|pour demain|derni[èe]re minute|\bhours?\b|\bopen\b|\bwhen\b|what time|tomorrow|last[- ]minute|horario|cu[áa]ndo/i],
  ['camera', /\bphotos?\b|ressembler|look like/i],
  ['box', /command|r[ée]serv|cueill|ramass|r[ée]cup[ée]r|livr(?:ez|aison)|\border|pick ?up|\bdeliver|\bbook\b|encargar|recog/i],
  ['store', /vitrine|display case|\bnom\b|\bname\b|cocovanille|graphies|spellings|propri[ée]taire|\bowns?\b/i],
  ['calendar', /\bdates?\b|saisons?\b|seasons?\b|temporada/i],
  ['coffee', /caf[ée]|coffee|boisson|(?:^|\s)thé(?:\s|\?|$)|assises|s’asseoir|\bseat/i],
  ['dessert', /paris-brest|vol-au-vent|tartes?\b|\btarts?\b/i],
  ['wheat', /\bpains?\b|baguettes?|\bbreads?\b|farine|flour|msemmen|harcha|marocain|moroccan/i],
  ['croissant', /croissants?|viennois|chocolatines?|que vend\b|\bsell\?|sur la carte|\bmenu\b/i],
  ['cake', /g[âa]teaux?|b[ûu]ches?|anniversaire|mariage|\bcakes?\b|yule|birthday|wedding|pastel/i],
  ['dessert', /p[âa]tisseries\b|pastries|desserts?/i],
  ['heart', /\bqui\b|\bchef\b|\bwho\b|fauteuil|wheelchair|histoire|story/i],
]

export function questionIcon(text = '') {
  const plain = String(text).replace(/\u00a0/g, ' ')
  return SUBJECTS.find(([, about]) => about.test(plain))?.[0] || 'help'
}
