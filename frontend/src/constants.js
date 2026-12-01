// Must match the enum in backend/server/src/models/SkinProfile.js
export const SKIN_TYPES = [
  { value: 'dry', label: 'Dry' },
  { value: 'oily', label: 'Oily' },
  { value: 'combination', label: 'Combination' },
  { value: 'normal', label: 'Normal' },
  { value: 'sensitive', label: 'Sensitive' },
  { value: 'unsure', label: "I'm not sure" },
]

export const CONCERNS = [
  'Acne',
  'Dryness',
  'Redness',
  'Dark spots',
  'Oiliness',
  'Rash or irritation',
  'Itching',
  'Wrinkles or aging',
]

export const DISCLAIMER_TEXT =
  'This result is AI-assisted informational guidance, not a confirmed medical diagnosis. It cannot replace a dermatologist or another qualified healthcare professional.'
