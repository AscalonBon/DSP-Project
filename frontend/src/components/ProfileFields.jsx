import { CONCERNS, SKIN_TYPES } from '../constants.js'
import { inputClass } from '../lib/format.js'

// Shared by the onboarding screen and the profile page.
export function ProfileFields({
  skinType,
  onSkinType,
  concerns,
  onToggleConcern,
  sensitivities,
  onSensitivities,
}) {
  return (
    <>
      <label className="grid gap-2 text-sm font-bold text-[#17223d]">
        Skin type
        <select className={inputClass} value={skinType} onChange={(e) => onSkinType(e.target.value)}>
          {SKIN_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
      </label>

      <fieldset className="grid gap-3">
        <legend className="mb-1 text-sm font-bold text-[#17223d]">Main concerns</legend>
        <div className="flex flex-wrap gap-2">
          {CONCERNS.map((concern) => {
            const selected = concerns.includes(concern)
            return (
              <label
                key={concern}
                className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold transition focus-within:ring-2 focus-within:ring-[#2168d7]/40 ${
                  selected
                    ? 'border-[#2168d7] bg-[#2168d7] text-white'
                    : 'border-[#d8e1ef] bg-white text-[#17223d] hover:border-[#2168d7]'
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={selected}
                  onChange={() => onToggleConcern(concern)}
                />
                {concern}
              </label>
            )
          })}
        </div>
      </fieldset>

      <label className="grid gap-2 text-sm font-bold text-[#17223d]">
        Known sensitivities or allergies (optional)
        <input
          className={inputClass}
          maxLength={200}
          placeholder="e.g. fragrance, certain sunscreens"
          value={sensitivities}
          onChange={(e) => onSensitivities(e.target.value)}
          type="text"
        />
      </label>
    </>
  )
}

export function ConsentFields({ imageProcessing, onImageProcessing, modelImprovement, onModelImprovement }) {
  return (
    <fieldset className="grid gap-4 rounded-2xl bg-[#edf3fb] p-5">
      <legend className="px-2 text-sm font-bold text-[#17223d]">Consent</legend>
      <label className="flex items-start gap-3 text-sm leading-6 text-[#17223d]">
        <input
          type="checkbox"
          className="mt-1.5 h-4 w-4 accent-[#2168d7]"
          checked={imageProcessing}
          onChange={(e) => onImageProcessing(e.target.checked)}
        />
        <span>
          <strong>Required for analysis.</strong> I agree that DermaCare may process the skin photos I upload
          to generate an AI-assisted result. My photos are kept private to my account and I can delete them
          at any time.
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm leading-6 text-[#17223d]">
        <input
          type="checkbox"
          className="mt-1.5 h-4 w-4 accent-[#2168d7]"
          checked={modelImprovement}
          onChange={(e) => onModelImprovement(e.target.checked)}
        />
        <span>
          <strong>Optional.</strong> I allow my photos and results to be used to improve DermaCare&apos;s
          models. I can change this later in my profile.
        </span>
      </label>
    </fieldset>
  )
}
