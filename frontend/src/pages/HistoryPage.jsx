import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHero } from '../components/SiteLayout.jsx'
import { Card, ErrorBox, Notice, Section, Spinner, StatusBadge } from '../components/ui.jsx'
import { api } from '../api.js'
import {
  btnDanger,
  btnPrimary,
  byNewest,
  formatDate,
  idOf,
  labelName,
  listFrom,
  toPercent,
} from '../lib/format.js'

function TrendChart({ points }) {
  const W = 640
  const H = 220
  const pad = 36
  const x = (i) => (points.length === 1 ? W / 2 : pad + (i * (W - 2 * pad)) / (points.length - 1))
  const y = (pct) => H - pad - (pct / 100) * (H - 2 * pad)
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(p.pct)}`).join(' ')

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Model confidence of each completed analysis over time" className="w-full">
      {[0, 50, 100].map((tick) => (
        <g key={tick}>
          <line x1={pad} x2={W - pad} y1={y(tick)} y2={y(tick)} stroke="#e3ebf7" />
          <text x={pad - 8} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="#65718a">
            {tick}%
          </text>
        </g>
      ))}
      <path d={path} fill="none" stroke="#2168d7" strokeWidth="2" />
      {points.map((p, i) => (
        <circle key={p.id} cx={x(i)} cy={y(p.pct)} r="5" fill="#2168d7">
          <title>{`${p.date}: ${labelName(p.label)} (${p.pct}%)`}</title>
        </circle>
      ))}
      <text x={pad} y={H - 8} fontSize="11" fill="#65718a">{points[0].date}</text>
      <text x={W - pad} y={H - 8} textAnchor="end" fontSize="11" fill="#65718a">
        {points[points.length - 1].date}
      </text>
    </svg>
  )
}

function Trends({ items }) {
  const completed = items.filter((item) => item.status === 'completed' && toPercent(item.result?.confidence) !== null)
  if (completed.length === 0) {
    return <p className="text-sm text-[#65718a]">Trends appear after your first completed analysis.</p>
  }

  const points = [...completed].reverse().map((item) => ({
    id: idOf(item),
    pct: toPercent(item.result.confidence),
    label: item.result.label,
    date: new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
  }))

  const counts = {}
  completed.forEach((item) => {
    counts[item.result.label] = (counts[item.result.label] ?? 0) + 1
  })
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1])
  const max = ranked[0][1]

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <h3 className="mb-2 text-sm font-bold text-[#17223d]">Confidence over time</h3>
        {points.length < 2 ? (
          <p className="text-sm text-[#65718a]">Complete at least two analyses to see a trend line.</p>
        ) : (
          <TrendChart points={points} />
        )}
      </div>
      <div>
        <h3 className="mb-3 text-sm font-bold text-[#17223d]">Results by category</h3>
        <ul className="grid gap-3">
          {ranked.map(([label, count]) => (
            <li key={label} className="grid gap-1">
              <div className="flex justify-between text-sm">
                <span className="font-semibold text-[#17223d]">{labelName(label)}</span>
                <span className="text-[#65718a]">{count}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#e3ebf7]">
                <div className="h-full rounded-full bg-[#2168d7]" style={{ width: `${(count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function CompareCard({ item }) {
  const pct = toPercent(item.result?.confidence)
  return (
    <div className="grid content-start gap-2 rounded-2xl bg-[#edf3fb] p-5 text-sm">
      <p className="text-[#65718a]">{formatDate(item.createdAt)}</p>
      <p className="text-2xl font-bold text-[#17223d]">{labelName(item.result?.label)}</p>
      <p>Confidence: <strong>{pct === null ? '—' : `${pct}%`}</strong></p>
      <p>Model: {item.modelVersion ?? '—'}</p>
      <Link to={`/analyses/${idOf(item)}`} className="font-bold text-[#2168d7] hover:underline">
        Open report
      </Link>
    </div>
  )
}

function Comparison({ a, b }) {
  const [older, newer] = new Date(a.createdAt) <= new Date(b.createdAt) ? [a, b] : [b, a]
  const pctOld = toPercent(older.result?.confidence)
  const pctNew = toPercent(newer.result?.confidence)
  const sameLabel = older.result?.label === newer.result?.label

  return (
    <Card className="grid gap-4">
      <h2 className="text-2xl text-[#17223d]">Comparison</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <CompareCard item={older} />
        <CompareCard item={newer} />
      </div>
      <Notice title="Summary">
        {sameLabel
          ? `Both analyses returned ${labelName(newer.result?.label)}.`
          : `The category changed from ${labelName(older.result?.label)} to ${labelName(newer.result?.label)}.`}{' '}
        {pctOld !== null && pctNew !== null && `Confidence changed by ${pctNew - pctOld >= 0 ? '+' : ''}${pctNew - pctOld} points.`}{' '}
        Comparing results is informational only. Talk to a dermatologist about any change you notice.
      </Notice>
    </Card>
  )
}

function HistoryPage() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState([])
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    let active = true
    api('/api/analyses')
      .then((data) => {
        if (active) setItems([...listFrom(data)].sort(byNewest))
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
    return () => {
      active = false
    }
  }, [])

  function toggleSelected(id) {
    setSelected((current) => {
      if (current.includes(id)) return current.filter((x) => x !== id)
      return current.length >= 2 ? [current[1], id] : [...current, id]
    })
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this analysis and its photo permanently?')) return
    setBusyId(id)
    try {
      await api(`/api/analyses/${id}`, { method: 'DELETE' })
      setItems((current) => current.filter((item) => idOf(item) !== id))
      setSelected((current) => current.filter((x) => x !== id))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId('')
    }
  }

  const comparable = items?.filter((item) => selected.includes(idOf(item))) ?? []

  return (
    <main>
      <PageHero
        eyebrow="History & trends"
        title="Your past analyses."
        description="Review earlier reports, compare two results side by side, and see how your results change over time."
      />
      <Section>
        <div className="grid gap-8">
          {error && <ErrorBox>{error}</ErrorBox>}
          {!items && !error && <Spinner />}

          {items && (
            <>
              <Card className="grid gap-4">
                <h2 className="text-2xl text-[#17223d]">Trends</h2>
                <Trends items={items} />
              </Card>

              {comparable.length === 2 && <Comparison a={comparable[0]} b={comparable[1]} />}

              <Card>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-2xl text-[#17223d]">All analyses ({items.length})</h2>
                  <Link to="/analyze" className={btnPrimary}>New analysis</Link>
                </div>
                {items.length === 0 ? (
                  <p className="text-sm text-[#65718a]">Nothing here yet. Your analyses will appear after your first photo.</p>
                ) : (
                  <>
                    <p className="mb-2 text-sm text-[#65718a]">Tick two analyses to compare them.</p>
                    <ul className="divide-y divide-[#e3ebf7]">
                      {items.map((item) => {
                        const id = idOf(item)
                        const pct = toPercent(item.result?.confidence)
                        return (
                          <li key={id} className="flex flex-wrap items-center gap-4 py-3">
                            <input
                              type="checkbox"
                              aria-label={`Select analysis from ${formatDate(item.createdAt)} for comparison`}
                              className="h-4 w-4 accent-[#2168d7]"
                              checked={selected.includes(id)}
                              disabled={item.status !== 'completed'}
                              onChange={() => toggleSelected(id)}
                            />
                            <Link to={`/analyses/${id}`} className="min-w-48 flex-1 transition hover:text-[#2168d7]">
                              <span className="font-semibold">
                                {item.result?.label ? labelName(item.result.label) : 'Analysis'}
                              </span>
                              {pct !== null && <span className="ml-2 text-sm text-[#65718a]">{pct}%</span>}
                              <span className="block text-sm text-[#65718a]">{formatDate(item.createdAt)}</span>
                            </Link>
                            <StatusBadge status={item.status} />
                            <button
                              type="button"
                              className={`${btnDanger} !px-4 !py-2`}
                              disabled={busyId === id}
                              onClick={() => handleDelete(id)}
                            >
                              {busyId === id ? 'Deleting…' : 'Delete'}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )}
              </Card>
            </>
          )}
        </div>
      </Section>
    </main>
  )
}

export default HistoryPage
