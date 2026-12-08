const COMMON_ROUTINE = [
  "Cleanse gently once or twice daily with a mild, fragrance-free cleanser.",
  "Apply a fragrance-free moisturizer, especially after bathing.",
  "Use broad-spectrum SPF 30 or higher on exposed skin every day.",
];

const BASE_BY_LABEL = {
  small_bumps: ["Avoid picking or squeezing the area.", "Use non-comedogenic skincare where suitable."],
  red_or_irritated_area: ["Avoid fragranced products and aggressive exfoliation.", "Use cool compresses if the area feels irritated."],
  dry_or_scaly_area: ["Use a richer fragrance-free moisturizer.", "Limit hot showers and harsh soap."],
  pigmented_spot: ["Protect the area from further sun exposure.", "Track changes in size, shape or color."],
  light_or_dark_patch: ["Avoid products marketed for rapid or aggressive lightening.", "Protect affected and surrounding skin from UV exposure."],
  other_visible_skin_change: ["Monitor the area and avoid trying unknown treatments.", "Photograph changes consistently only for comparison."],
  unable_to_assess: ["Take a clearer, evenly lit photo and repeat the analysis.", "Avoid making treatment decisions from this result."],
};

export function recommendationsFor(label) {
  const care = BASE_BY_LABEL[label] ?? BASE_BY_LABEL.other_visible_skin_change;
  const unable = label === "unable_to_assess";
  return {
    contentVersion: "groq-education-v1",
    summary: unable
      ? "The photo was not clear enough for a useful visual category."
      : "This is an informational visual category, not a diagnosis.",
    routine: COMMON_ROUTINE,
    care,
    safetyNotes: [
      "Do not use this result to diagnose or select prescription treatment.",
      "Seek prompt professional care for severe pain, rapid spread, infection, bleeding, fever or a changing lesion.",
    ],
  };
}
