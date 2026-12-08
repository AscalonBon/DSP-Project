import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHero } from '../components/SiteLayout.jsx'
import { Card, Disclaimer, ErrorBox, Notice, Section, Spinner } from '../components/ui.jsx'
import { api } from '../api.js'
import { btnPrimary, btnSecondary } from '../lib/format.js'

const MAX_SIDE = 1024 // images are resized in the browser before upload
const MIN_SIDE = 224 // smallest side the model can use
const MAX_FILE_MB = 15
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']

const TIPS = [
  'Use bright, even, natural light. Avoid harsh shadows and direct flash.',
  'Photograph one area at a time, close enough that it fills most of the frame.',
  'Keep the camera steady and tap the screen to focus before taking the photo.',
  'No filters, makeup or heavy edits on the area you want analyzed.',
  'Include a little healthy skin around the area for comparison.',
]

// Cheap, in-browser checks on a 256px copy: average brightness and sharpness (variance of the Laplacian).
// These are hints only: they never block the upload.
function measureQuality(canvas) {
  const scale = 256 / Math.max(canvas.width, canvas.height)
  const w = Math.max(8, Math.round(canvas.width * scale))
  const h = Math.max(8, Math.round(canvas.height * scale))
  const small = document.createElement('canvas')
  small.width = w
  small.height = h
  const ctx = small.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(canvas, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)

  const gray = new Float32Array(w * h)
  let sum = 0
  for (let i = 0; i < w * h; i++) {
    const g = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]
    gray[i] = g
    sum += g
  }

  let lapSum = 0
  let lapSq = 0
  let n = 0
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w]
      lapSum += lap
      lapSq += lap * lap
      n++
    }
  }
  const mean = lapSum / n
  return { brightness: sum / (w * h), sharpness: lapSq / n - mean * mean }
}

function qualityWarnings({ brightness, sharpness }) {
  const warnings = []
  if (brightness < 60) warnings.push('The photo looks quite dark. Move somewhere brighter with even light.')
  if (brightness > 220) warnings.push('The photo looks overexposed. Avoid flash or harsh direct sunlight.')
  if (sharpness < 15) warnings.push('The photo might be out of focus. Hold the camera steady and retake it if you can.')
  return warnings
}

async function prepareImage(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()

  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process image'))), 'image/jpeg', 0.85),
  )
  return { blob, width: canvas.width, height: canvas.height, quality: measureQuality(canvas) }
}

const STAGE_TEXT = {
  preparing: 'Preparing your photo…',
  creating: 'Starting your analysis…',
  uploading: 'Uploading and analyzing. This can take a few seconds…',
}

function AnalyzePage() {
  const navigate = useNavigate()
  const [image, setImage] = useState(null)
  const [stage, setStage] = useState('')
  const [error, setError] = useState('')
  const [needsConsent, setNeedsConsent] = useState(false)
  const [analysisMode, setAnalysisMode] = useState('')
  const [modeError, setModeError] = useState('')
  const busy = Boolean(stage)

  useEffect(() => {
    let cancelled = false
    api('/api/health')
      .then(({ analysisMode: mode }) => {
        if (!cancelled) setAnalysisMode(mode)
      })
      .catch((err) => {
        if (!cancelled) setModeError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Release the preview URL when the photo changes or the page closes.
  useEffect(() => {
    const url = image?.url
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [image])

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = '' // allow choosing the same file again
    if (!file) return

    setError('')
    setNeedsConsent(false)
    if (!ACCEPTED.includes(file.type)) {
      setError('Please choose a JPEG, PNG or WebP image.')
      return
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`That file is larger than ${MAX_FILE_MB} MB. Please choose a smaller photo.`)
      return
    }

    setStage('preparing')
    try {
      const prepared = await prepareImage(file)
      if (Math.min(prepared.width, prepared.height) < MIN_SIDE) {
        setImage(null)
        setError(`This photo is too small. Each side should be at least ${MIN_SIDE}px.`)
        return
      }
      setImage({
        blob: prepared.blob,
        url: URL.createObjectURL(prepared.blob),
        width: prepared.width,
        height: prepared.height,
        warnings: qualityWarnings(prepared.quality),
      })
    } catch {
      setError('Could not read this image. Please try a different photo.')
    } finally {
      setStage('')
    }
  }

  async function handleAnalyze() {
    if (!image) return
    setError('')
    setNeedsConsent(false)
    setStage('creating')
    try {
      const created = await api('/api/analyses', { method: 'POST' })
      setStage('uploading')
      const form = new FormData()
      form.append('image', image.blob, 'skin.jpg')
      await api(`/api/analyses/${created.id}/image`, { method: 'POST', body: form })
      navigate(`/analyses/${created.id}`)
    } catch (err) {
      setNeedsConsent(err.status === 403)
      setError(err.message)
      setStage('')
    }
  }

  return (
    <main>
      <PageHero
        eyebrow="New analysis"
        title="Upload a skin photo."
        description="Take a clear photo or choose one from your device. We check it on your device first, then send a resized copy for analysis."
      />
      <Section>
        <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
          <Card className="grid content-start gap-6">
            {image ? (
              <figure className="grid gap-3">
                <img
                  src={image.url}
                  alt="Preview of the photo you selected"
                  className="max-h-[28rem] w-full rounded-2xl bg-[#edf3fb] object-contain"
                />
                <figcaption className="text-sm text-[#65718a]">
                  {image.width} × {image.height}px, resized for upload
                </figcaption>
              </figure>
            ) : (
              <div className="grid min-h-64 place-items-center rounded-2xl border-2 border-dashed border-[#b7c9e3] bg-[#f6f9fe] p-8 text-center text-sm leading-6 text-[#65718a]">
                {stage === 'preparing' ? (
                  <Spinner label={STAGE_TEXT.preparing} />
                ) : (
                  <p>No photo selected yet. Take a photo or upload one to begin.</p>
                )}
              </div>
            )}

            {image?.warnings.map((warning) => (
              <Notice key={warning} tone="warning" title="Photo quality tip">
                {warning}
              </Notice>
            ))}

            <div className="flex flex-wrap gap-3">
              <label className={`${btnSecondary} cursor-pointer focus-within:ring-2 focus-within:ring-[#2168d7]/40 ${busy ? 'pointer-events-none opacity-50' : ''}`}>
                {image ? 'Retake photo' : 'Take a photo'}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={handleFile}
                  disabled={busy}
                />
              </label>
              <label className={`${btnSecondary} cursor-pointer focus-within:ring-2 focus-within:ring-[#2168d7]/40 ${busy ? 'pointer-events-none opacity-50' : ''}`}>
                Upload from device
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={handleFile}
                  disabled={busy}
                />
              </label>
              <button type="button" className={btnPrimary} onClick={handleAnalyze} disabled={!image || busy}>
                Analyze photo
              </button>
            </div>

            {(stage === 'creating' || stage === 'uploading') && <Spinner label={STAGE_TEXT[stage]} />}

            {error && (
              <ErrorBox>
                {error}{' '}
                {needsConsent && (
                  <Link to="/profile" className="font-bold underline">
                    Review your consent settings.
                  </Link>
                )}
              </ErrorBox>
            )}
            {modeError && <ErrorBox>Could not determine the analysis mode: {modeError}</ErrorBox>}
          </Card>

          <div className="grid content-start gap-6">
            {analysisMode === 'demo' && (
              <Notice tone="warning" title="Always seek professional help">
                The uploaded photo will be analyzed. The report will show a general diagnostic,
                not a reliable assessment of your skin.
              </Notice>
            )}
            <Card>
              <h2 className="mb-3 text-xl text-[#17223d]">Tips for a good photo</h2>
              <ul className="grid gap-3 text-sm leading-6 text-[#394050]">
                {TIPS.map((tip) => (
                  <li key={tip} className="flex gap-3">
                    <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2168d7]" />
                    {tip}
                  </li>
                ))}
              </ul>
            </Card>
            {analysisMode === 'demo' ? (
              <Notice title="Not a medical diagnosis">
                Demo responses are randomly selected educational examples, not an assessment of your skin or
                personal medical advice.
              </Notice>
            ) : (
              <Disclaimer />
            )}
          </div>
        </div>
      </Section>
    </main>
  )
}

export default AnalyzePage
