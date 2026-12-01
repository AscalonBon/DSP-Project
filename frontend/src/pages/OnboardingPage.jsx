import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConsentFields, ProfileFields } from '../components/ProfileFields.jsx'
import { PageHero } from '../components/SiteLayout.jsx'
import { Card, Disclaimer, ErrorBox, Section } from '../components/ui.jsx'
import { api } from '../api.js'
import { useAuth } from '../context/AuthContext.jsx'
import { btnPrimary } from '../lib/format.js'

function OnboardingPage() {
  const { refreshUser } = useAuth()
  const navigate = useNavigate()
  const [skinType, setSkinType] = useState('unsure')
  const [concerns, setConcerns] = useState([])
  const [sensitivities, setSensitivities] = useState('')
  const [imageProcessing, setImageProcessing] = useState(false)
  const [modelImprovement, setModelImprovement] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function toggleConcern(concern) {
    setConcerns((current) =>
      current.includes(concern) ? current.filter((c) => c !== concern) : [...current, concern],
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!imageProcessing) {
      setError('Please accept the required consent so we can analyze your photos.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await api('/api/me/profile', {
        method: 'PUT',
        body: { skinType, concerns, sensitivities, consent: { imageProcessing, modelImprovement } },
      })
      await refreshUser() // updates user.onboarded
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <main>
      <PageHero
        eyebrow="Getting started"
        title="Tell us about your skin."
        description="A few quick questions help personalize the educational guidance you receive. You can change any of this later."
      />
      <Section narrow>
        <Card>
          <form onSubmit={handleSubmit} className="grid gap-6">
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
            <Disclaimer />
            {error && <ErrorBox>{error}</ErrorBox>}
            <button className={btnPrimary} disabled={saving} type="submit">
              {saving ? 'Saving…' : 'Save and continue'}
            </button>
          </form>
        </Card>
      </Section>
    </main>
  )
}

export default OnboardingPage
