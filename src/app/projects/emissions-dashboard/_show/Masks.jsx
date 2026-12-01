// Comedy and tragedy: the theatre's oldest sign, drawn here as one original line mark in Grand red.
// Used twice only: small on the Lobby ticket, large at the Curtain Call. No client code needed.

// One face, drawn once and reused: a shield-shaped mask with eye holes, brows and a mouth.
// `mood` 1 = comedy (smile, raised brows), -1 = tragedy (frown, sad brows).
function Face({ mood }) {
  const happy = mood > 0;
  return (
    <>
      <path className="gt-mask-face" d="M6 9C17 2 47 2 58 9C61 33 55 56 32 72C9 56 3 33 6 9Z" />
      {/* eyes */}
      <path className="gt-mask-hole" d={happy ? "M14 28Q20 20 27 28Q20 31 14 28Z" : "M14 26Q20 33 27 26Q20 22 14 26Z"} />
      <path className="gt-mask-hole" d={happy ? "M37 28Q44 20 50 28Q44 31 37 28Z" : "M37 26Q44 33 50 26Q44 22 37 26Z"} />
      {/* brows */}
      <path className="gt-mask-line" d={happy ? "M13 19Q20 13 27 18" : "M13 22Q20 19 27 15"} />
      <path className="gt-mask-line" d={happy ? "M37 18Q44 13 51 19" : "M37 15Q44 19 51 22"} />
      {/* mouth */}
      <path className="gt-mask-hole" d={happy ? "M19 43Q32 58 45 43Q32 51 19 43Z" : "M20 56Q32 42 44 56Q32 49 20 56Z"} />
      {/* ribbon tied at the temple */}
      <path className="gt-mask-line" d={happy ? "M6 10C-2 6 -6 16 -13 13" : "M58 10C66 6 70 16 77 13"} />
    </>
  );
}

export default function Masks({ className = "", title }) {
  return (
    <svg className={`gt-masks ${className}`} viewBox="-16 -6 160 100" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {/* tragedy behind, tilted right; comedy in front, tilted left, overlapping it */}
      <g transform="translate(66 6) rotate(13 32 38)"><Face mood={-1} /></g>
      <g transform="translate(6 12) rotate(-13 32 38)"><Face mood={1} /></g>
    </svg>
  );
}
