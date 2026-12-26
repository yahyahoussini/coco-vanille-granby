// What a person typed stays with them through the identity check (ActionForm, draft.js): what is written down, and the one line.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldsOf, readFields, writeFields, isDirty, draftLine } from '../../../src/components/studio/draft.js'

const field = (name, value, extra = {}) => ({ name, value, type: 'text', defaultValue: value, ...extra })

test('never written down: passwords, keys, NIP, codes; a person’s own « J’ai vérifié » is not carried over', () => {
  const { values, again } = readFields([
    field('price[]', '7,35'),
    field('pin', '4321', { type: 'password' }),
    field('anything', 'hunter2', { type: 'password' }),
    field('secret', 'sk_live_x', { type: 'password' }),
    field('publishable', 'pk_live_x'),
    field('code', '1234'),
    field('confirm', 'true', { type: 'checkbox', checked: true }),
  ])
  assert.deepEqual(values, [['price[]', '7,35'], ['pin', null], ['anything', null], ['secret', null], ['publishable', null], ['code', null], ['confirm', null]])
  assert.deepEqual(again, ['pin', 'anything', 'secret', 'publishable', 'code', 'confirm'])
  assert.ok(!JSON.stringify(values).match(/4321|hunter2|sk_live|pk_live|1234/))
})

test('an empty secret field asks for nothing; hidden, file and button elements are left alone', () => {
  const { values, again } = readFields([field('pin', '', { type: 'password' }), field('productId', '3', { type: 'hidden' }), field('photo', '', { type: 'file' }), { name: 'go', type: 'submit' }, { name: '', type: 'text', value: 'x' }])
  assert.deepEqual(values, [['pin', null]])
  assert.deepEqual(again, [])
})

test('boxes and radios keep their state, by position', () => {
  const zero = field('role', 'comptoir', { type: 'radio', checked: false })
  const one = field('role', 'gerant', { type: 'radio', checked: true })
  const { values } = readFields([zero, one])
  assert.deepEqual(values, [['role', false], ['role', true]])
  const back = [field('role', 'comptoir', { type: 'radio', checked: true }), field('role', 'gerant', { type: 'radio', checked: false })]
  assert.equal(writeFields(back, values), true)
  assert.deepEqual(back.map((b) => b.checked), [false, true])
})

test('refilled by position; a secret stays empty and a disabled field stays as it is', () => {
  const els = [field('price[]', '7,25'), field('pin', '', { type: 'password' }), field('online', 'true', { type: 'checkbox', checked: false, disabled: true })]
  assert.equal(writeFields(els, [['price[]', '7,35'], ['pin', null], ['online', true]]), true)
  assert.equal(els[0].value, '7,35')
  assert.equal(els[1].value, '')
  assert.equal(els[2].checked, false)
})

test('a form that changed gets nothing: a price must not land on the wrong format', () => {
  const els = [field('price[]', '7,25'), field('price[]', '9,00')]
  assert.equal(writeFields(els, [['price[]', '1,00']]), false)
  assert.equal(writeFields(els, [['label[]', 'x'], ['price[]', '1,00']]), false)
  assert.equal(els[0].value, '7,25')
})

test('the line: the plan’s words for an « Enregistrer… » button, the button’s own word otherwise', () => {
  assert.equal(draftLine({ confirmed: true, kept: true, button: 'Enregistrer les formats et les prix' }), 'C’est confirmé. Vos changements sont encore là : appuyez sur Enregistrer.')
  assert.equal(draftLine({ confirmed: true, kept: true, button: 'Ajouter à la carte' }), 'C’est confirmé. Vos changements sont encore là : appuyez sur « Ajouter à la carte ».')
  assert.equal(draftLine({ confirmed: true, kept: true, again: ['pin'], button: 'Ajouter' }), 'C’est confirmé. Vos changements sont encore là. Retapez le NIP, puis appuyez sur « Ajouter ».')
  assert.equal(draftLine({ confirmed: true, kept: false, again: ['pin'], button: 'Changer le NIP' }), 'C’est confirmé. Retapez le NIP, puis appuyez sur « Changer le NIP ».')
  assert.equal(draftLine({ confirmed: true, kept: false, again: ['publishable', 'secret'], button: 'Vérifier et activer' }), 'C’est confirmé. Collez de nouveau les clés, puis appuyez sur « Vérifier et activer ».')
  assert.equal(draftLine({ confirmed: true, kept: true, again: ['confirm'], button: 'Enregistrer la vérification' }), 'C’est confirmé. Vos changements sont encore là. Cochez de nouveau « J’ai vérifié », puis appuyez sur Enregistrer.')
  assert.equal(draftLine({ confirmed: true, kept: false, button: 'Ces prix sont les bons' }), 'C’est confirmé. Rien n’est encore changé : appuyez de nouveau sur « Ces prix sont les bons ».')
})

test('the line never says « confirmé » when the check was not done', () => {
  assert.match(draftLine({ confirmed: false, kept: true }), /^Rien n’est enregistré/)
  assert.equal(draftLine({ confirmed: false, kept: false, again: ['pin'] }), null)
})

test('dirty: only what changed since the page came', () => {
  assert.equal(isDirty([field('a', 'x'), field('b', '', { type: 'checkbox', checked: false, defaultChecked: false })]), false)
  assert.equal(isDirty([{ ...field('a', 'x'), value: 'y' }]), true)
  assert.equal(isDirty([field('b', '', { type: 'checkbox', checked: true, defaultChecked: false })]), true)
  assert.equal(isDirty([{ name: 's', type: 'select-one', options: [{ selected: true, defaultSelected: false }, { selected: false, defaultSelected: true }] }]), true)
})

test('fieldsOf keeps the form’s own order', () => {
  assert.deepEqual(fieldsOf([field('a', '1'), field('b', '2')]).map((f) => f.name), ['a', 'b'])
})
