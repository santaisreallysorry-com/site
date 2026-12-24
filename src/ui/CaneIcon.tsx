import {
  CANE_BODY,
  CANE_H,
  CANE_OUTLINE,
  CANE_OUTLINE_WIDTH,
  CANE_RED,
  CANE_STRIPES,
  CANE_W,
  CANE_WHITE,
} from '../render/cane'

const HEIGHT_EM = 1.2

export default function CaneIcon() {
  return (
    <svg
      className="cane-icon"
      viewBox={`0 0 ${CANE_W} ${CANE_H}`}
      width={`${((HEIGHT_EM * CANE_W) / CANE_H).toFixed(3)}em`}
      height={`${HEIGHT_EM}em`}
      style={{ verticalAlign: '-0.24em' }}
      aria-hidden="true"
    >
      <path d={CANE_BODY} fill={CANE_WHITE} />
      <path d={CANE_STRIPES} fill={CANE_RED} />
      <path
        d={CANE_BODY}
        fill="none"
        stroke={CANE_OUTLINE}
        strokeWidth={CANE_OUTLINE_WIDTH}
        strokeLinejoin="round"
      />
    </svg>
  )
}
