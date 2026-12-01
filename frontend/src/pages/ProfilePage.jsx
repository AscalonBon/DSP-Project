import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConsentFields, ProfileFields } from '../components/ProfileFields.jsx'
import { PageHero } from '../components/SiteLayout.jsx'
import { Card, ErrorBox, Notice, Section, Spinner } from '../components/ui.jsx'
import { api } from '../api.js'
import { useAuth } from '../context/AuthContext.jsx'
import { btnDanger, btnPrimary, formatDate, inputClass } from '../lib/format.js'

function ProfilePage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState(false)
  const [skinType, setSkinType] = useState('unsure')
  const [concerns, setConcerns] = useState([])
  const [sensitivities, setSensitivities] = useState('')
  const [imageProcessing, setImageProcessing] = useState(false)
  const [modelImprovement, setModelImprovement] = useState(false)
  const [consentMeta, setConsentMeta] = useState(null)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState({ type: '', text: '' })
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    let active = true
    api('/api/me/profile')
      .then(({ profile, consent }) => {
        if (!active) return
        if (profile) {
          setSkinType(profile.skinType ?? 'unsure')
          setConcerns(profile.concerns ?? [])
          setSensitivities(profile.sensitivities ?? '')
        }
        setImageProcessing(Boolean(consent?.imageProcessing))
        setModelImprovement(Boolean(consent?.modelImprovement))
        setConsentMeta(consent)
      })
      .catch((err) => {
        if (active) setStatus({ type: 'error', text: err.message })
      })
      .finally(() => {
        if (active) setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  function toggleConcern(concern) {
    setConcerns((current) =>
      current.includes(concern) ? current.filter((c) => c !== concern) : [...current, concern],
    )
  }

  async function handleSave(event) {
    event.preventDefault()
    setSaving(true)
    setStatus({ type: '', text: '' })
    try {
      const data = await api('/api/me/profile', {
        method: 'PUT',
        body: { skinType, concerns, sensitivities, consent: { imageProcessing, modelImprovement } },
      })
      setConsentMeta(data.consent)
      setStatus({ type: 'ok', text: 'Your profile and consent settings were saved.' })
    } catch (err) {
      setStatus({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true)
    setDeleteError('')
    try {
      await api('/api/me', { method: 'DELETE' })
      await logout()
      navigate('/', { replace: true })
    } catch (err) {
      setDeleteError(err.message)
      setDeleting(false)
    }
  }

  return (
    <main>
      <PageHero
        eyebrow="Profile & privacy"
        title="Your profile and data."
        description="Update your skin profile, manage what you have consented to, and delete your data at any time."
      />
      <Section narrow>
        <div className="grid gap-8">
          <Card className="grid gap-1">
            <p className="text-sm text-[#65718a]">Signed in as</p>
            <p className="text-xl font-bold text-[#17223d]">{user.name}</p>
            <p className="text-sm text-[#65718a]">{user.email}</p>
          </Card>

          <Card>
            {!loaded ? (
              <Spinner />
            ) : (
              <form onSubmit={handleSave} className="grid gap-6">
                <h2 className="text-2xl text-[#17223d]">Skin profile</h2>
                <ProfileFields
                  skinType={skinType}
                  onSkinType={setSkinType}
                  concerns={concerns}
                  onToggleConcern={toggleConcern}
                  sensitivities={sensitivities}
                  onSensitivities={setSensitivities}
                />
                <ConsentFields
                  imageProcessing={imageProcessing}
                  onImageProcessing={setImageProcessing}
                  modelImprovement={modelImprovement}
                  onModelImprovement={setModelImprovement}
                />
                {consentMeta?.acceptedAt && (
                  <p className="text-xs text-[#65718a]">
                    Consent version {consentMeta.version ?? '—'} last saved {formatDate(consentMeta.acceptedAt)}.
                  </p>
                )}
                {!imageProcessing && (
                  <Notice tone="warning" title="Analysis is turned off">
                    Without the required consent you cannot analyze new photos.
                  </Notice>
                )}
                {status.text && (status.type === 'error' ? (
                  <ErrorBox>{status.text}</ErrorBox>
                ) : (
                  <p className="rounded-xl bg-[#e3f5ea] p-4 text-sm text-[#17643a]" role="status">{status.text}</p>
                ))}
                <div>
                  <button className={btnPrimary} disabled={saving} type="submit">
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </form>
            )}
          </Card>

          <Card className="grid gap-3">
            <h2 className="text-2xl text-[#17223d]">How your data is handled</h2>
            <ul className="grid gap-2 text-sm leading-6 text-[#394050]">
              <li>We store your account details, your skin profile answers, your analysis results and the resized photos you upload.</li>
              <li>Photos are private to your account and are only used to produce your result, unless you opt in to model improvement.</li>
              <li>You can delete any analysis (and its photo) from your history, or delete your whole account below.</li>
              <li>Results are AI-assisted information, not a medical diagnosis.</li>
            </ul>
          </Card>

          <Card className="grid gap-4 border border-[#f0c4be]">
            <h2 className="text-2xl text-[#7a1f16]">Delete my account and data</h2>
            <p className="text-sm leading-6 text-[#394050]">
              This permanently deletes your account, profile, every analysis and all uploaded photos. It cannot be undone.
              Type <strong>DELETE</strong> to confirm.
            </p>
            <input
              className={inputClass}
              aria-label="Type DELETE to confirm"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              type="text"
            />
            {deleteError && <ErrorBox>{deleteError}</ErrorBox>}
            <div>
              <button
                type="button"
                className={btnDanger}
                disabled={confirmText !== 'DELETE' || deleting}
                onClick={handleDeleteAccount}
              >
                {deleting ? 'Deleting…' : 'Delete everything'}
              </button>
            </div>
          </Card>
        </div>
      </Section>
    </main>
  )
}

export default ProfilePage
