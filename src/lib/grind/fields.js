// Every field a user can pick. `live` = the board has roles for it today; the rest switch on later
// without touching anyone's saved settings. `short` is the board's filter label.
export const FIELDS = [
  { id: "swe", label: "Software", short: "SWE", live: true },
  { id: "pm", label: "Product", short: "PM", live: true },
  { id: "data", label: "Data & AI", short: "Data", live: true },
  { id: "quant", label: "Quant", short: "Quant", live: true },
  { id: "hardware", label: "Hardware & Electrical", short: "Hardware", live: true },
  { id: "cyber", label: "Cybersecurity", live: false },
  { id: "engineering", label: "Mechanical & other engineering", live: false },
  { id: "finance", label: "Finance & accounting", live: false },
  { id: "consulting", label: "Consulting & strategy", live: false },
  { id: "marketing", label: "Marketing & sales", live: false },
  { id: "business", label: "Business & operations", live: false },
];

export const FIELD_IDS = FIELDS.map((f) => f.id);
/** The tracks the board has roles for, in filter order. */
export const BOARD_TRACKS = FIELDS.filter((f) => f.live);
const LIVE = new Set(BOARD_TRACKS.map((f) => f.id));
/** Someone's saved picks that the board can show (later fields stay saved but don't filter yet). */
export const livePicks = (tracks) => (tracks || []).filter((t) => LIVE.has(t));
