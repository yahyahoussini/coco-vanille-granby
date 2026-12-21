// « Votre bon de commande »: the order slip under the sketch in « l'atelier » (CakeAtelier.js). A line is written in
// as each question is answered, in the order the shop needs them; at the last step each line is a button that goes
// back to its question. Styles: motion.css (« Le bon de commande »).

export function AtelierTicket({ title, lines, onEdit, current }) {
  if (!lines.length) return null
  return (
    <div className={`atelier-ticket${onEdit ? ' is-recap' : ''}`}>
      <p className="atelier-ticket-title">{title}</p>
      <dl>
        {lines.map((l, i) => (
          <div key={l.key} className={`atelier-ticket-line${l.step === current ? ' is-current' : ''}`} style={{ '--n': i }}>
            <dt>{l.label}</dt>
            <dd>
              {onEdit ? (
                <button type="button" onClick={() => onEdit(l.step)} aria-label={`${l.label} : ${l.value}`}>
                  <span>{l.value}</span>
                  <span className="atelier-ticket-edit" aria-hidden="true">
                    ✎
                  </span>
                </button>
              ) : (
                l.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
