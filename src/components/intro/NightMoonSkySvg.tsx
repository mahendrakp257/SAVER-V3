import React from 'react';

interface NightMoonSkySvgProps {
  moonX?: number;
  moonY?: number;
  parallaxX?: number;
}

const NIGHT_STARS = [
  { x: -40, y: 148, r: 1.3, o: 0.55 },
  { x: 110, y: 155, r: 1.4, o: 0.65 },
  { x: 230, y: 195, r: 1.0, o: 0.45 },
  { x: 350, y: 136, r: 1.7, o: 0.74 },
  { x: 485, y: 174, r: 1.2, o: 0.48 },
  { x: 610, y: 142, r: 1.4, o: 0.58 },
  { x: 720, y: 215, r: 1.1, o: 0.45 },
  { x: 965, y: 148, r: 1.5, o: 0.62 },
  { x: 1090, y: 192, r: 1.1, o: 0.44 },
  { x: 1215, y: 156, r: 1.5, o: 0.66 },
  { x: 1345, y: 138, r: 1.7, o: 0.72 },
  { x: 1470, y: 205, r: 1.2, o: 0.48 },
  { x: 1585, y: 160, r: 1.5, o: 0.65 },
  { x: 1715, y: 185, r: 1.3, o: 0.52 },
];

/**
 * Realistic full moon with spherical limb shading, soft-edged lunar maria (seas),
 * crater ray highlights, atmospheric halo, and quiet night stars.
 */
export const NightMoonSkySvg: React.FC<NightMoonSkySvgProps> = ({
  moonX = 840,
  moonY = 175,
  parallaxX = 0,
}) => {
  const glowId = React.useId();
  const sphereId = React.useId();
  const rimShadowId = React.useId();
  const moonClipId = React.useId();
  const mariaSoftId = React.useId();

  return (
    <g aria-hidden="true">
      <defs>
        {/* Soft atmospheric moon halo */}
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F1F5F9" stopOpacity="0.45" />
          <stop offset="28%" stopColor="#93C5FD" stopOpacity="0.2" />
          <stop offset="58%" stopColor="#1E3A8A" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#06070B" stopOpacity="0" />
        </radialGradient>

        {/* Spherical lunar surface lighting (bright sunlit center-right, natural limb falloff) */}
        <radialGradient id={sphereId} cx="58%" cy="42%" r="58%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#EEF2F7" />
          <stop offset="82%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#94A3B8" />
        </radialGradient>

        {/* Soft-feathered lunar sea gradient (fast GPU/CPU fill without filter stall) */}
        <radialGradient id={mariaSoftId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7E8FA8" stopOpacity="0.78" />
          <stop offset="62%" stopColor="#8B9BB2" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#94A3B8" stopOpacity="0" />
        </radialGradient>

        {/* Subtle terminator / spherical shadow on lower-left limb */}
        <radialGradient id={rimShadowId} cx="64%" cy="38%" r="68%">
          <stop offset="55%" stopColor="#0F172A" stopOpacity="0" />
          <stop offset="86%" stopColor="#1E293B" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.34" />
        </radialGradient>

        <clipPath id={moonClipId}>
          <circle cx="0" cy="0" r="46" />
        </clipPath>
      </defs>

      {/* Quiet night stars with subtle background parallax drift */}
      <g transform={`translate(${parallaxX}, 0)`}>
        {NIGHT_STARS.map((star, idx) => (
          <circle
            key={idx}
            cx={star.x}
            cy={star.y}
            r={star.r}
            fill="#E2E8F0"
            opacity={star.o}
          />
        ))}
        <g transform="translate(350, 136)" opacity="0.7" fill="#F8FAFC">
          <path d="M 0 -6 L 1 -1 L 6 0 L 1 1 L 0 6 L -1 1 L -6 0 L -1 -1 Z" />
        </g>
        <g transform="translate(1345, 138)" opacity="0.65" fill="#F8FAFC">
          <path d="M 0 -5 L 0.8 -0.8 L 5 0 L 0.8 0.8 L 0 5 L -0.8 0.8 L -5 0 L -0.8 -0.8 Z" />
        </g>
      </g>

      {/* Realistic Full Moon */}
      <g transform={`translate(${moonX}, ${moonY})`}>
        {/* Outer atmospheric corona */}
        <circle cx="0" cy="0" r="170" fill={`url(#${glowId})`} />
        <circle cx="0" cy="0" r="56" fill="#E2E8F0" opacity="0.12" />

        {/* Moon Sphere Base */}
        <circle cx="0" cy="0" r="46" fill={`url(#${sphereId})`} />

        {/* Organic Soft-Edged Lunar Maria (Seas) & Craters clipped to Moon Sphere */}
        <g clipPath={`url(#${moonClipId})`}>
          <g opacity="0.88">
            {/* Oceanus Procellarum (left dark expanse) */}
            <ellipse cx="-24" cy="2" rx="20" ry="24" transform="rotate(-14 -24 2)" fill={`url(#${mariaSoftId})`} />
            {/* Mare Imbrium (upper-left basin) */}
            <ellipse cx="-14" cy="-21" rx="16" ry="12" transform="rotate(-18 -14 -21)" fill={`url(#${mariaSoftId})`} />
            {/* Mare Serenitatis & Mare Tranquillitatis (upper-right & center-right) */}
            <ellipse cx="12" cy="-16" rx="13" ry="10" transform="rotate(14 12 -16)" fill={`url(#${mariaSoftId})`} />
            <ellipse cx="15" cy="2" rx="15" ry="12" transform="rotate(-10 15 2)" fill={`url(#${mariaSoftId})`} />
            {/* Mare Crisium (far-right small oval sea) */}
            <ellipse cx="31" cy="-8" rx="6.5" ry="8" transform="rotate(10 31 -8)" fill={`url(#${mariaSoftId})`} />
            {/* Mare Humorum / Nubium (lower-left soft patch) */}
            <ellipse cx="-16" cy="21" rx="13" ry="9" transform="rotate(20 -16 21)" fill={`url(#${mariaSoftId})`} />
          </g>

          {/* Subtle Highlands & Bright Crater Ejecta (Tycho / Copernicus) */}
          <g opacity="0.48">
            {/* Tycho bright ray spot in southern highlands */}
            <circle cx="-4" cy="27" r="2.2" fill="#FFFFFF" />
            <line x1="-4" y1="27" x2="-18" y2="38" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.5" />
            <line x1="-4" y1="27" x2="12" y2="39" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.45" />
            <line x1="-4" y1="27" x2="6" y2="12" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.35" />

            {/* Copernicus & Kepler bright craters */}
            <circle cx="-13" cy="2" r="2.6" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.8" />
            <circle cx="-26" cy="-4" r="1.8" fill="#F1F5F9" />
            <circle cx="15" cy="21" r="2.1" fill="#F8FAFC" opacity="0.7" />
          </g>

          {/* Spherical limb darkening overlay */}
          <circle cx="0" cy="0" r="46" fill={`url(#${rimShadowId})`} />
        </g>
      </g>
    </g>
  );
};
