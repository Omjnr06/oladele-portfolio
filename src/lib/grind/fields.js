// Every field a user can pick. `live` = the board has roles for it today; the rest switch on in
// Phase 3/4 without touching anyone's saved settings.
export const FIELDS = [
  { id: "swe", label: "Software", live: true },
  { id: "pm", label: "Product", live: true },
  { id: "data", label: "Data & AI", live: false },
  { id: "quant", label: "Quant", live: false },
  { id: "hardware", label: "Hardware & Electrical", live: false },
  { id: "cyber", label: "Cybersecurity", live: false },
  { id: "engineering", label: "Mechanical & other engineering", live: false },
  { id: "finance", label: "Finance & accounting", live: false },
  { id: "consulting", label: "Consulting & strategy", live: false },
  { id: "marketing", label: "Marketing & sales", live: false },
  { id: "business", label: "Business & operations", live: false },
];

export const FIELD_IDS = FIELDS.map((f) => f.id);
