import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { formatDate, idOf, labelName, listFrom, toPercent } from '../lib/format.js'
import { Card, Notice, Spinner, StatusBadge } from './ui.jsx'

const METRIC_LABELS = {
  users: 'Users',
  analyses: 'Analyses',
  completedAnalyses: 'Completed',
  failedAnalyses: 'Failed',
  feedbackCount: 'Feedback received',
  avgRating: 'Avg. feedback rating',
  incorrectReports: 'Reported as incorrect',
}

function humanize(key) {
  return METRIC_LABELS[key] ?? key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())
}

// Shown on the dashboard for users whose role is "admin".
// Expects: GET /api/admin/metrics -> { users, analyses, ... } and GET /api/admin/analyses -> { items: [...] }
function AdminPanel() {
  const [metrics, setMetrics] = useState(null)
  const [analyses, setAnalyses] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([api('/api/admin/metrics'), api('/api/admin/analyses')])
      .then(([m, a]) => {
        if (!active) return
        setMetrics(m)
        setAnalyses(listFrom(a))
      })
      .catch((err) => {
        if (active) setError(err.status === 404 ? 'The admin API is not available yet.' : err.message)
      })
    return () => {
      active = false
    }
  }, [])

  const tiles = metrics ? Object.entries(metrics).filter(([, value]) => typeof value === 'number') : []

  return (
    <section className="grid gap-6">
      <h2 className="text-2xl text-[#17223d]">Admin overview</h2>

      {error && <Notice tone="warning" title="Admin data unavailable">{error}</Notice>}
      {!error && !metrics && <Spinner />}

      {tiles.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map(([key, value]) => (
            <Card key={key} className="!p-5">
              <p className="text-sm text-[#65718a]">{humanize(key)}</p>
              <p className="mt-1 text-3xl font-bold text-[#17223d]">{value}</p>
            </Card>
          ))}
        </div>
      )}

      {analyses && (
        <Card className="overflow-x-auto">
          <h3 className="mb-4 text-lg font-bold text-[#17223d]">Recent analyses (all users)</h3>
          {analyses.length === 0 ? (
            <p className="text-sm text-[#65718a]">No analyses yet.</p>
          ) : (
            <table className="w-full min-w-160 text-left text-sm">
              <thead className="text-[#65718a]">
                <tr>
                  <th className="pb-2 font-semibold">Date</th>
                  <th className="pb-2 font-semibold">User</th>
                  <th className="pb-2 font-semibold">Status</th>
                  <th className="pb-2 font-semibold">Result</th>
                  <th className="pb-2 font-semibold">Confidence</th>
                  <th className="pb-2 font-semibold">Model</th>
                </tr>
              </thead>
              <tbody>
                {analyses.slice(0, 20).map((item) => (
                  <tr key={idOf(item)} className="border-t border-[#e3ebf7]">
                    <td className="py-2">{formatDate(item.createdAt)}</td>
                    <td className="py-2">{item.user?.email ?? item.userEmail ?? '—'}</td>
                    <td className="py-2"><StatusBadge status={item.status} /></td>
                    <td className="py-2">{item.result?.label ? labelName(item.result.label) : '—'}</td>
                    <td className="py-2">
                      {toPercent(item.result?.confidence) !== null ? `${toPercent(item.result.confidence)}%` : '—'}
                    </td>
                    <td className="py-2">{item.modelVersion ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </section>
  )
}

export default AdminPanel
