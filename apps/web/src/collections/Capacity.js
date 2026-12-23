import { isOwnerOrManager, isTeam } from '../lib/access.js'
import { DAY, hiddenFromOwner } from './avance.js'

const DAYS = [
  { value: 'Monday', label: 'lundi' },
  { value: 'Tuesday', label: 'mardi' },
  { value: 'Wednesday', label: 'mercredi' },
  { value: 'Thursday', label: 'jeudi' },
  { value: 'Friday', label: 'vendredi' },
  { value: 'Saturday', label: 'samedi' },
  { value: 'Sunday', label: 'dimanche' },
]

// Daily capacity per production category; date overrides from « Boutique & heures ».
export const CapacityPools = {
  slug: 'capacity-pools',
  labels: { singular: 'Ce qu’on peut préparer', plural: 'Ce qu’on peut préparer' },
  admin: { useAsTitle: 'productionCategory', group: 'Boutique', hidden: hiddenFromOwner },
  access: { read: isTeam, create: isOwnerOrManager, update: isOwnerOrManager, delete: isOwnerOrManager },
  fields: [
    { name: 'productionCategory', type: 'text', label: 'Catégorie de production', required: true },
    {
      name: 'unit',
      type: 'select',
      label: 'Unité',
      defaultValue: 'items',
      options: [
        { value: 'items', label: 'Articles' },
        { value: 'cakes', label: 'Gâteaux' },
        { value: 'boxes', label: 'Boîtes' },
      ],
    },
    { name: 'defaultPerDay', type: 'number', label: 'Quantité par jour', admin: { description: 'Vide : pas de commande en ligne pour cette catégorie.' } },
    {
      name: 'perWeekday',
      type: 'array',
      label: 'Par jour de la semaine',
      labels: { singular: 'Jour', plural: 'Jours' },
      admin: { description: 'Remplace la quantité par jour, pour ces jours-là.' },
      fields: [
        { name: 'day', type: 'select', label: 'Jour', required: true, options: DAYS },
        { name: 'capacity', type: 'number', label: 'Quantité', required: true, min: 0 },
      ],
    },
    // A date override wins over the weekday and the default (holiday caps, season days: 10 §3.4).
    { name: 'overrides', type: 'array', label: 'Dates particulières', labels: { singular: 'Date', plural: 'Dates' }, fields: [{ name: 'date', type: 'date', label: 'Date', required: true, admin: { date: DAY } }, { name: 'capacity', type: 'number', label: 'Quantité', required: true, min: 0 }] },
  ],
}
