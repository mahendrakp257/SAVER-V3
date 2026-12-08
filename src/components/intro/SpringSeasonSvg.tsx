import React from 'react';

interface SpringSeasonSvgProps {
  elapsedMs: number;
}

const PETAL_SEEDS = [
  { baseX: 80, baseY: 270, speedX: 34, speedY: 24, amp: 14, phase: 0.2, size: 4.5, rot: 20 },
  { baseX: 230, baseY: 190, speedX: 26, speedY: 28, amp: 18, phase: 1.4, size: 3.8, rot: -15 },
  { baseX: 390, baseY: 320, speedX: 36, speedY: 22, amp: 12, phase: 2.3, size: 4.2, rot: 35 },
  { baseX: 540, baseY: 220, speedX: 29, speedY: 26, amp: 16, phase: 0.9, size: 3.6, rot: -28 },
  { baseX: 690, baseY: 260, speedX: 32, speedY: 25, amp: 15, phase: 3.1, size: 4.4, rot: 12 },
  { baseX: 840, baseY: 200, speedX: 28, speedY: 29, amp: 19, phase: 1.9, size: 4.0, rot: -40 },
  { baseX: 980, baseY: 310, speedX: 34, speedY: 23, amp: 13, phase: 0.5, size: 3.7, rot: 25 },
  { baseX: 1120, baseY: 240, speedX: 30, speedY: 27, amp: 16, phase: 2.7, size: 4.3, rot: -18 },
  { baseX: 1270, baseY: 290, speedX: 27, speedY: 24, amp: 15, phase: 1.1, size: 3.9, rot: 30 },
  { baseX: 1420, baseY: 215, speedX: 33, speedY: 26, amp: 14, phase: 3.8, size: 4.5, rot: -22 },
  { baseX: 1560, baseY: 265, speedX: 29, speedY: 28, amp: 17, phase: 0.7, size: 3.8, rot: 15 },
  { baseX: 1710, baseY: 205, speedX: 31, speedY: 23, amp: 15, phase: 2.2, size: 4.2, rot: -32 },
  { baseX: 1840, baseY: 300, speedX: 28, speedY: 25, amp: 13, phase: 1.6, size: 4.0, rot: 28 },
];

/**
 * Spring season atmosphere: moonlit dark-silhouetted cherry blossom trees
 * flanking both buildings on the unified page and soft pink petals drifting continuously.
 */
export const SpringSeasonSvg: React.FC<SpringSeasonSvgProps> = ({ elapsedMs }) => {
  const t = elapsedMs / 1000;

  const renderBlossomTree = (
    tx: number,
    ty: number,
    scale = 1,
    flip = false,
    opacity = 1
  ) => (
    <g
      transform={`translate(${tx}, ${ty}) scale(${flip ? -scale : scale}, ${scale})`}
      opacity={opacity}
      aria-hidden="true"
    >
      {/* Graceful dark trunk & boughs */}
      <path
        d="
          M 0 180
          Q 4 126 -4 88
          Q -10 56 -32 32
          M -2 92
          Q 18 66 44 48
          M -12 66
          Q -38 56 -56 42
          M 16 66
          Q 30 42 26 20
        "
        fill="none"
        stroke="#070A14"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="
          M 0 180
          Q 4 126 -4 88
          Q -10 56 -32 32
          M -2 92
          Q 18 66 44 48
        "
        fill="none"
        stroke="#243A78"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Layered Moonlit Spring Blossom Canopies */}
      <g opacity="0.92">
        <circle cx="-32" cy="30" r="24" fill="#9D174D" opacity="0.45" />
        <circle cx="14" cy="24" r="26" fill="#9D174D" opacity="0.42" />
        <circle cx="44" cy="46" r="22" fill="#BE185D" opacity="0.4" />
        <circle cx="-54" cy="42" r="19" fill="#BE185D" opacity="0.42" />

        <circle cx="-34" cy="26" r="18" fill="#F472B6" opacity="0.62" />
        <circle cx="16" cy="20" r="20" fill="#F9A8D4" opacity="0.7" />
        <circle cx="44" cy="42" r="16" fill="#F9A8D4" opacity="0.65" />
        <circle cx="-54" cy="39" r="14" fill="#FBCFE8" opacity="0.68" />
        <circle cx="-8" cy="40" r="17" fill="#FBCFE8" opacity="0.72" />
        <circle cx="24" cy="36" r="13" fill="#FDF2F8" opacity="0.62" />
        <circle cx="-20" cy="14" r="12" fill="#FDF2F8" opacity="0.58" />
      </g>
    </g>
  );

  return (
    <g aria-hidden="true">
      {/* Unified Spring Blossom Trees flanking both buildings */}
      {renderBlossomTree(28, 542, 0.88, false, 1)}
      {renderBlossomTree(360, 574, 0.7, true, 0.72)}
      {renderBlossomTree(1646, 542, 0.88, true, 1)}

      {/* Gently Drifting Spring Blossom Petals */}
      {PETAL_SEEDS.map((p, idx) => {
        const px = ((p.baseX + t * p.speedX + Math.sin(t * 1.4 + p.phase) * p.amp) % 1940) - 120;
        const py = 140 + ((p.baseY - 140 + t * p.speedY) % 550);
        const angle = p.rot + t * 38 * (idx % 2 === 0 ? 1 : -1);
        const opacity = py > 660 ? Math.max(0, 1 - (py - 660) / 35) : 0.78;
        return (
          <g
            key={idx}
            transform={`translate(${px}, ${py}) rotate(${angle})`}
            opacity={opacity}
          >
            <ellipse
              cx="0"
              cy="0"
              rx={p.size}
              ry={p.size * 0.56}
              fill={idx % 3 === 0 ? '#FDF2F8' : idx % 2 === 0 ? '#FBCFE8' : '#F9A8D4'}
            />
          </g>
        );
      })}
    </g>
  );
};
