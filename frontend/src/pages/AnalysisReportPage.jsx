import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHero } from '../components/SiteLayout.jsx'
import {
  Card,
  ConfidenceBar,
  Disclaimer,
  ErrorBox,
  Notice,
  Section,
  Spinner,
  StatusBadge,
} from '../components/ui.jsx'
import { api, fetchBlobUrl } from '../api.js'
import { btnDanger, btnPrimary, btnSecondary, formatDate, inputClass, labelName, toPercent } from '../lib/format.js'

const POLL_MS = 2000
const MAX_POLLS = 30

function FeedbackForm({ analysisId }) {
  const [rating, setRating] = useState(0)
  const [category, setCategory] = useState('helpful')
  const [comment, setComment] = useState('')
  const [state, setState] = useState({ sending: false, done: false, error: '' })

  async function handleSubmit(event) {
    event.preventDefault()
    if (!rating) {
      setState({ sending: false, done: false, error: 'Please choose a rating from 1 to 5.' })
      return
    }
    setState({ sending: true, done: false, error: '' })
    try {
      await api('/api/feedback', { method: 'POST', body: { analysisId, rating, category, comment } })
      setState({ sending: false, done: true, error: '' })
    } catch (err) {
      setState({ sending: false, done: false, error: err.message })
    }
  }

  if (state.done) return <p className="text-sm font-semibold text-[#17643a]">Thank you for your feedback.</p>

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <div role="radiogroup" aria-label="Rating" className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} out of 5`}
            onClick={() => setRating(n)}
            className={`h-10 w-10 rounded-full border text-sm font-bold transition ${
              rating === n
                ? 'border-[#2168d7] bg-[#2168d7] text-white'
                : 'border-[#d8e1ef] bg-white text-[#17223d] hover:border-[#2168d7]'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <label className="grid gap-2 text-sm font-bold text-[#17223d]">
        What best describes your feedback?
        <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="helpful">The result was helpful</option>
          <option value="incorrect">The result seems incorrect</option>
          <option value="photo">There was a problem with my photo</option>
          <option value="other">Something else</option>
        </select>
      </label>
      <label className="grid gap-2 text-sm font-bold text-[#17223d]">
        Comment (optional)
        <textarea
          className={inputClass}
          rows={3}
          maxLength={500}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </label>
      {state.error && <ErrorBox>{state.error}</ErrorBox>}
      <div>
        <button type="submit" className={btnSecondary} disabled={state.sending}>
          {state.sending ? 'Sending…' : 'Send feedback'}
        </button>
      </div>
    </form>
  )
}

function AnalysisReportPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [analysis, setAnalysis] = useState(null)
  const [error, setError] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [deleting, setDeleting] = useState(false)
  const status = analysis?.status
  const isDemo = analysis?.modelVersion === 'demo-random-v1'

  // Load the analysis; keep polling while the AI service is still working.
  useEffect(() => {
    let cancelled = false
    let timer
    let polls = 0

    async function load() {
      try {
        const data = await api(`/api/analyses/${id}`)
        if (cancelled) return
        setAnalysis(data)
        if (['pending', 'processing'].includes(data.status) && polls++ < MAX_POLLS) {
          timer = setTimeout(load, POLL_MS)
        }
      } catch (err) {
        if (!cancelled) setError(err.message)
      }
    }
    load()

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [id])

  // The image is private, so it is fetched with the auth header and shown from a blob URL.
  useEffect(() => {
    if (status !== 'completed') return
    let cancelled = false
    let url = ''
    fetchBlobUrl(`/api/analyses/${id}/image`)
      .then((blobUrl) => {
        if (cancelled) {
          URL.revokeObjectURL(blobUrl)
          return
        }
        url = blobUrl
        setImageUrl(blobUrl)
      })
      .catch(() => {}) // the report still works without the thumbnail
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [id, status])

  async function handleDelete() {
    if (!window.confirm('Delete this analysis and its photo permanently? This cannot be undone.')) return
    setDeleting(true)
    try {
      await api(`/api/analyses/${id}`, { method: 'DELETE' })
      navigate('/analyses', { replace: true })
    } catch (err) {
      setError(err.message)
      setDeleting(false)
    }
  }

  const result = analysis?.result ?? {}
  const topPredictions = result.topPredictions ?? []
  const recommendations = analysis?.recommendations
  const recommendationSections = recommendations
    ? [
        ['Skincare routine', recommendations.routine],
        ['Care tips', recommendations.care],
        ['Safety notes', recommendations.safetyNotes],
      ].filter(([, items]) => Array.isArray(items) && items.length > 0)
    : []

  return (
    <main>
      <PageHero
        eyebrow="Analysis report"
        title={
          status === 'completed' && isDemo
            ? result.demoTopic
            : status === 'completed'
              ? labelName(result.label)
              : 'Your analysis'
        }
        description={isDemo
          ? 'Result show the following'
          : 'AI-assisted informational guidance based on your photo. It is not a diagnosis.'}
      />
      <Section>
        <div className="grid gap-8">
          {error && <ErrorBox>{error}</ErrorBox>}
          {!analysis && !error && <Spinner label="Loading your report…" />}

          {(status === 'pending' || status === 'processing') && (
            <Card>
              <Spinner label="Analyzing your photo. This page updates automatically…" />
            </Card>
          )}

          {status === 'failed' && (
            <Card className="grid gap-4">
              <ErrorBox>{analysis.error || 'The analysis could not be completed.'}</ErrorBox>
              <div>
                <Link to="/analyze" className={btnPrimary}>Try again with a new photo</Link>
              </div>
            </Card>
          )}

          {status === 'completed' && (
            <>
              {result.redFlag && (
                <Notice tone="danger" title="Please see a dermatologist">
                  This result belongs to a category that can be serious. Book an appointment with a qualified
                  dermatologist or doctor soon, whatever the confidence score says.
                </Notice>
              )}
              {result.uncertain && !isDemo && (
                <Notice tone="warning" title="The model is not confident about this result">
                  Treat it as inconclusive. Try a clearer photo, and consult a dermatologist if the concern
                  persists or worries you.
                </Notice>
              )}

              <div className="grid gap-8 lg:grid-cols-[2fr_3fr]">
                <Card className="grid content-start gap-4">
                  {imageUrl ? (
                    <img src={imageUrl} alt="The photo you submitted" className="w-full rounded-2xl object-contain" />
                  ) : (
                    <div className="grid min-h-48 place-items-center rounded-2xl bg-[#edf3fb] text-sm text-[#65718a]">
                      Photo unavailable
                    </div>
                  )}
                  <dl className="grid gap-1 text-sm text-[#65718a]">
                    <div className="flex justify-between gap-4">
                      <dt>Analyzed</dt>
                      <dd>{formatDate(analysis.createdAt)}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>{isDemo ? 'Report type' : 'Model version'}</dt>
                      <dd>{isDemo ? 'Educational sample' : analysis.modelVersion ?? '—'}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt>Status</dt>
                      <dd><StatusBadge status={status} /></dd>
                    </div>
                  </dl>
                </Card>

                <Card className="grid content-start gap-6">
                  {isDemo ? (
                    <div className="grid gap-3">
                      <h2 className="text-2xl text-[#17223d]">About this topic</h2>
                      <p className="text-4xl font-bold text-[#2168d7]">{result.demoTopic}</p>
                      <p className="leading-7 text-[#394050]">{result.demoResponse}</p>
                      <p className="text-sm leading-6 text-[#65718a]">
                        A Generated educational information, not an assessment and should not be treated as diagnosis
                      </p>
                    </div>
                  ) : (
                    <div>
                      <h2 className="text-2xl text-[#17223d]">Most likely category</h2>
                      <p className="mt-2 text-4xl font-bold text-[#2168d7]">{labelName(result.label)}</p>
                    </div>
                  )}
                  {toPercent(result.confidence) !== null && (
                    <ConfidenceBar value={result.confidence} label="Model confidence" />
                  )}
                  {topPredictions.length > 1 && (
                    <div className="grid gap-3">
                      <h3 className="text-sm font-bold text-[#17223d]">Other possibilities</h3>
                      {topPredictions.map((p) => (
                        <ConfidenceBar key={p.label} value={p.confidence} label={labelName(p.label)} />
                      ))}
                    </div>
                  )}
                  {!isDemo && <Disclaimer />}
                </Card>
              </div>

              {!isDemo && (
                <Card className="grid gap-6">
                  <h2 className="text-2xl text-[#17223d]">Educational guidance</h2>
                  {recommendations?.summary && (
                    <p className="leading-7 text-[#394050]">{recommendations.summary}</p>
                  )}
                  {recommendationSections.length === 0 && !recommendations?.summary && (
                    <p className="text-sm text-[#65718a]">Guidance for this result is not available yet.</p>
                  )}
                  <div className="grid gap-6 md:grid-cols-3">
                    {recommendationSections.map(([title, items]) => (
                      <div key={title}>
                        <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-[#326da8]">{title}</h3>
                        <ul className="grid gap-2 text-sm leading-6 text-[#394050]">
                          {items.map((item) => (
                            <li key={item} className="flex gap-3">
                              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2168d7]" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs leading-5 text-[#65718a]">
                    These are general, non-prescription suggestions. They do not replace advice from a healthcare
                    professional.
                  </p>
                </Card>
              )}

              <Card className="grid gap-4">
                <h2 className="text-2xl text-[#17223d]">Was this report useful?</h2>
                <FeedbackForm analysisId={id} />
              </Card>
            </>
          )}

          <div className="flex flex-wrap gap-3">
            <Link to="/analyze" className={btnPrimary}>New analysis</Link>
            <Link to="/analyses" className={btnSecondary}>Back to history</Link>
            {analysis && (
              <button type="button" className={btnDanger} onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Delete this analysis'}
              </button>
            )}
          </div>
        </div>
      </Section>
    </main>
  )
}

export default AnalysisReportPage
