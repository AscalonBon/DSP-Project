import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminPanel from '../components/AdminPanel.jsx'
import { PageHero } from '../components/SiteLayout.jsx'
import { Card, Disclaimer, ErrorBox, Section, Spinner, StatusBadge } from '../components/ui.jsx'
import { api } from '../api.js'
import { useAuth } from '../context/AuthContext.jsx'
import {
  btnPrimary,
  btnSecondary,
  byNewest,
  formatDate,
  idOf,
  labelName,
  listFrom,
  toPercent,
} from '../lib/format.js'

function Stat({ label, value }) {
  return (
    <Card className="!p-5">
      <p className="text-sm text-[#65718a]">{label}</p>
      <p className="mt-1 text-3xl font-bold text-[#17223d]">{value}</p>
    </Card>
  )
}

function DashboardPage() {
  const { user } = useAuth()
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const isAdmin = user.role === 'admin'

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

  const completed = items?.filter((item) => item.status === 'completed') ?? []
  const latest = completed[0]
  const firstName = user.name?.split(' ')[0] ?? 'there'

  return (
    <main>
      <PageHero
        eyebrow={isAdmin ? 'Admin dashboard' : 'Your dashboard'}
        title={`Hello, ${firstName}.`}
        description="Start a new skin analysis, review past results, or manage your profile and privacy."
      />
      <Section>
        <div className="grid gap-10">
          <div className="flex flex-wrap gap-3">
            <Link to="/analyze" className={btnPrimary}>New analysis</Link>
            <Link to="/analyses" className={btnSecondary}>History &amp; trends</Link>
            <Link to="/profile" className={btnSecondary}>Profile &amp; privacy</Link>
          </div>

          {error && <ErrorBox>Could not load your analyses: {error}</ErrorBox>}
          {!items && !error && <Spinner />}

          {items && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <Stat label="Total analyses" value={items.length} />
                <Stat label="Completed" value={completed.length} />
                <Stat label="Latest result" value={latest ? labelName(latest.result?.label) : '—'} />
              </div>

              <Card>
                <h2 className="mb-4 text-2xl text-[#17223d]">Recent analyses</h2>
                {items.length === 0 ? (
                  <p className="text-sm text-[#65718a]">
                    You have no analyses yet. <Link className="font-bold text-[#2168d7] hover:underline" to="/analyze">Start your first one.</Link>
                  </p>
                ) : (
                  <ul className="divide-y divide-[#e3ebf7]">
                    {items.slice(0, 5).map((item) => (
                      <li key={idOf(item)}>
                        <Link
                          to={`/analyses/${idOf(item)}`}
                          className="flex flex-wrap items-center justify-between gap-3 py-3 transition hover:text-[#2168d7]"
                        >
                          <span className="font-semibold">
                            {item.result?.label ? labelName(item.result.label) : 'Analysis'}
                            {toPercent(item.result?.confidence) !== null && (
                              <span className="ml-2 font-normal text-[#65718a]">{toPercent(item.result.confidence)}%</span>
                            )}
                          </span>
                          <span className="flex items-center gap-3 text-sm text-[#65718a]">
                            {formatDate(item.createdAt)}
                            <StatusBadge status={item.status} />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </>
          )}

          {isAdmin && <AdminPanel />}

          <Disclaimer />
        </div>
      </Section>
    </main>
  )
}

export default DashboardPage
