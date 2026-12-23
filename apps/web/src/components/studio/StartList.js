import { StartToggle } from './StartToggle'
import { START_HIDDEN_COOKIE } from '@/lib/studio/todo'

// « Pour bien démarrer »: the launch steps in the order of docs/22, what is left of each, done steps checked (lib/studio/todo.js).
export function StartList({ lines, hideable = false }) {
  const done = lines.filter((l) => l.done).length
  return (
    <section aria-labelledby="demarrer">
      <div className="card-head">
        <h2 id="demarrer">Pour bien démarrer</h2>
        <span className="tag" data-tone={done === lines.length ? 'ok' : 'warn'}>
          {done} sur {lines.length}
        </span>
      </div>
      <ol className="rows card start-list">
        {lines.map((l, i) => (
          <li key={l.key} data-done={l.done || undefined}>
            <span className="start-mark" aria-hidden="true">
              {l.done ? '✓' : i + 1}
            </span>
            <span className="grow">
              {l.title}
              <small className="meta">{l.done ? 'C’est fait' : l.left}</small>
            </span>
            {!l.done && (
              <a className="btn" href={l.href}>
                {l.action}
              </a>
            )}
          </li>
        ))}
      </ol>
      {hideable && <StartToggle cookie={START_HIDDEN_COOKIE} label="Masquer cette liste" hide />}
    </section>
  )
}
