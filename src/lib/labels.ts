import type { CollectionConfig, Field } from 'payload'

const sentence = (name: string) => {
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/\burl\b/, 'address')
  return words[0].toUpperCase() + words.slice(1)
}

const label = (field: Field): Field => {
  if (field.type === 'tabs') return { ...field, tabs: field.tabs.map((tab) => ({ ...tab, fields: tab.fields.map(label) })) }
  const named = 'name' in field && !('label' in field) ? { ...field, label: sentence(field.name) } : field
  return 'fields' in named ? ({ ...named, fields: named.fields.map(label) } as Field) : named
}

/** Payload writes labels in Title Case. Ours are in sentence case, unless a field has its own. */
export const sentenceLabels = (collection: CollectionConfig): CollectionConfig => ({
  ...collection,
  fields: collection.fields.map(label),
})
