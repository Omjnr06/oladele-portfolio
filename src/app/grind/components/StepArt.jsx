// The small drawing in each "How it works" card. Still by default; when the card is hovered it acts out
// its step (CSS in globals.css, .step-*): the list scrolls, the box ticks, the dot moves along the stages.
const BOX = { width: 56, height: 24, viewBox: "0 0 56 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, className: "step-art ml-auto shrink-0" };

function Browse() {
  return (
    <svg {...BOX}>
      <clipPath id="step-list-clip">
        <rect x="8" y="3" width="40" height="18" rx="3" />
      </clipPath>
      <rect x="8" y="3" width="40" height="18" rx="3" />
      <g clipPath="url(#step-list-clip)">
        <g className="step-list">
          {[7, 13, 19, 25].map((y, i) => (
            <path key={y} d={`M13 ${y}h${i % 2 ? 22 : 30}`} opacity={i === 0 ? 1 : 0.55} />
          ))}
        </g>
      </g>
    </svg>
  );
}

function Mark() {
  return (
    <svg {...BOX}>
      <rect x="6" y="5" width="14" height="14" rx="3" />
      <path className="step-tick" d="M9.5 12.2l2.6 2.6 4.6-5.2" strokeWidth="1.8" />
      <path d="M26 9h22M26 15h14" opacity="0.55" />
    </svg>
  );
}

function Track() {
  return (
    <svg {...BOX}>
      <path d="M4 12h48" opacity="0.4" />
      {[4, 28, 52].map((x) => (
        <circle key={x} cx={x} cy="12" r="2.6" fill="var(--color-panel)" />
      ))}
      <circle className="step-dot" cx="4" cy="12" r="3.4" stroke="none" />
    </svg>
  );
}

export const STEP_ART = [Browse, Mark, Track];
