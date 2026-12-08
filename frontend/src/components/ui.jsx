import { DISCLAIMER_TEXT } from '../constants.js'
import { toPercent } from '../lib/format.js'

export function Section({ children, narrow = false }) {
  return (
    <section className="min-h-[60vh] bg-[#edf3fb] px-6 py-12 md:px-12">
      <div className={`mx-auto ${narrow ? 'max-w-4xl' : 'max-w-360'}`}>{children}</div>
    </section>
  )
}

export function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-3xl bg-white p-6 shadow-[0_16px_45px_rgba(16,35,63,0.10)] sm:p-8 ${className}`}
    >
      {children}
    </div>
  )
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex items-center gap-3 text-sm text-[#65718a]" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#d8e1ef] border-t-[#2168d7]" />
      {label}
    </div>
  )
}

export function PageLoading() {
  return (
    <main className="grid min-h-screen place-items-center pt-24">
      <Spinner />
    </main>
  )
}

export function ErrorBox({ children }) {
  return (
    <p className="rounded-xl bg-[#fdecea] p-4 text-sm leading-6 text-[#7a1f16]" role="alert">
      {children}
    </p>
  )
}

const TONES = {
  info: 'border-[#2168d7] bg-[#edf3fb] text-[#17223d]',
  warning: 'border-[#d99a00] bg-[#fff7e0] text-[#5c4300]',
  danger: 'border-[#c0392b] bg-[#fdecea] text-[#7a1f16]',
}

export function Notice({ tone = 'info', title, children }) {
  return (
    <div className={`rounded-2xl border-l-4 p-4 text-sm leading-6 ${TONES[tone]}`} role="note">
      {title && <p className="font-bold">{title}</p>}
      <div>{children}</div>
    </div>
  )
}

export function Disclaimer() {
  return <Notice title="Not a medical diagnosis">{DISCLAIMER_TEXT}</Notice>
}

export function ConfidenceBar({ value, label }) {
  const percent = toPercent(value)
  if (percent === null) return null
  return (
    <div className="grid gap-1">
      <div className="flex justify-between text-sm">
        <span className="font-semibold text-[#17223d]">{label}</span>
        <span className="text-[#65718a]">{percent}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-[#e3ebf7]">
        <div className="h-full rounded-full bg-[#2168d7]" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

const STATUS_STYLES = {
  completed: 'bg-[#e3f5ea] text-[#17643a]',
  pending: 'bg-[#edf3fb] text-[#2168d7]',
  processing: 'bg-[#edf3fb] text-[#2168d7]',
  failed: 'bg-[#fdecea] text-[#7a1f16]',
}

export function StatusBadge({ status }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${STATUS_STYLES[status] ?? 'bg-[#edf3fb] text-[#65718a]'}`}
    >
      {status ?? 'unknown'}
    </span>
  )
}
