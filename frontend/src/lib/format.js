export const inputClass =
  'rounded-xl border border-[#d8e1ef] px-4 py-3 font-normal outline-none transition focus:border-[#2168d7] focus:ring-2 focus:ring-[#2168d7]/15'

export const btnPrimary =
  'inline-block rounded-full bg-[#2168d7] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#1957bb] disabled:cursor-not-allowed disabled:opacity-50'

export const btnSecondary =
  'inline-block rounded-full border-2 border-[#2168d7] px-6 py-[10px] text-sm font-bold text-[#2168d7] transition hover:bg-[#2168d7] hover:text-white disabled:cursor-not-allowed disabled:opacity-50'

export const btnDanger =
  'inline-block rounded-full bg-[#c0392b] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#a53125] disabled:cursor-not-allowed disabled:opacity-50'

export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function labelName(label) {
  if (!label) return 'Unknown'
  const text = String(label).replace(/[_-]+/g, ' ').trim()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Accepts 0-1 (preferred) or 0-100 and returns a whole-number percentage.
export function toPercent(confidence) {
  if (typeof confidence !== 'number' || Number.isNaN(confidence)) return null
  return Math.round(confidence > 1 ? confidence : confidence * 100)
}

// The API may return an array or { items: [...] }.
export function listFrom(data) {
  return Array.isArray(data) ? data : (data?.items ?? [])
}

export function idOf(item) {
  return item?.id ?? item?._id
}

export function byNewest(a, b) {
  return new Date(b.createdAt) - new Date(a.createdAt)
}
