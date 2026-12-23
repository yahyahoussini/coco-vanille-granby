'use client'

import { CheckboxField, SelectField, useAuth, useDocumentInfo } from '@payloadcms/ui'

// The owner on their own record, wherever it opens (« Mon compte », the list of people, a side panel): by the record, not the URL.
function useOwnerOnOwnRecord() {
  const { user } = useAuth()
  const { id } = useDocumentInfo()
  return user?.role === 'proprietaire' && id !== undefined && String(id) === String(user.id)
}

// Role, « actif » and « peut fermer » on the owner's own record: nothing to decide there, and one wrong tick locks the shop out of
// its own account. Only the display: the value stays in the form and the server's rules on these fields do not change. Not
// admin.condition: on `role`, a required field, it would drop NOT NULL from the column (see collections/avance.js).
export function RoleNotOnOwnRecord(props) {
  return useOwnerOnOwnRecord() ? null : <SelectField {...props} />
}

export function CheckboxNotOnOwnRecord(props) {
  return useOwnerOnOwnRecord() ? null : <CheckboxField {...props} />
}
