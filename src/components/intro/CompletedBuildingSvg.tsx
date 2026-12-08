import React from 'react';

interface CompletedBuildingSvgProps {
  x?: number;
  y?: number;
  scale?: number;
}

type WindowTone = 'warm' | 'amber' | 'cool' | 'dark';

interface FloorWindowSpec {
  col: number;
  tone: WindowTone;
  hasSilhouette?: boolean;
}

const TOWER_FLOORS: FloorWindowSpec[][] = [
  // Floor 7 (top floor)
  [
    { col: 0, tone: 'warm' },
    { col: 1, tone: 'dark' },
    { col: 2, tone: 'amber', hasSilhouette: true },
    { col: 3, tone: 'dark' },
    { col: 4, tone: 'warm' },
  ],
  // Floor 6
  [
    { col: 0, tone: 'dark' },
    { col: 1, tone: 'cool' },
    { col: 2, tone: 'dark' },
    { col: 3, tone: 'warm' },
    { col: 4, tone: 'amber' },
  ],
  // Floor 5
  [
    { col: 0, tone: 'amber' },
    { col: 1, tone: 'warm', hasSilhouette: true },
    { col: 2, tone: 'dark' },
    { col: 3, tone: 'dark' },
    { col: 4, tone: 'cool' },
  ],
  // Floor 4
  [
    { col: 0, tone: 'dark' },
    { col: 1, tone: 'dark' },
    { col: 2, tone: 'warm' },
    { col: 3, tone: 'amber', hasSilhouette: true },
    { col: 4, tone: 'warm' },
  ],
  // Floor 3
  [
    { col: 0, tone: 'warm' },
    { col: 1, tone: 'cool' },
    { col: 2, tone: 'dark' },
    { col: 3, tone: 'warm' },
    { col: 4, tone: 'dark' },
  ],
  // Floor 2
  [
    { col: 0, tone: 'dark' },
    { col: 1, tone: 'amber' },
    { col: 2, tone: 'warm' },
    { col: 3, tone: 'dark' },
    { col: 4, tone: 'amber' },
  ],
];

const WING_FLOORS: FloorWindowSpec[][] = [
  // Wing Floor 5
  [
    { col: 0, tone: 'dark' },
    { col: 1, tone: 'warm' },
    { col: 2, tone: 'dark' },
  ],
  // Wing Floor 4
  [
    { col: 0, tone: 'amber', hasSilhouette: true },
    { col: 1, tone: 'dark' },
    { col: 2, tone: 'cool' },
  ],
  // Wing Floor 3
  [
    { col: 0, tone: 'dark' },
    { col: 1, tone: 'warm' },
    { col: 2, tone: 'amber' },
  ],
  // Wing Floor 2
  [
    { col: 0, tone: 'cool' },
    { col: 1, tone: 'dark' },
    { col: 2, tone: 'warm' },
  ],
];

const TONE_FILL: Record<WindowTone, string> = {
  warm: '#FDE68A',
  amber: '#F59E0B',
  cool: '#60A5FA',
  dark: '#0C142B',
};

/**
 * Anime-inspired dark multistorey completed apartment building:
 * - 7-story main tower + 5-story recessed side wing with rooftop penthouse, railings & beacon
 * - Deep charcoal-navy silhouette with moonlit rim edge
 * - Warm golden-amber and cool moonlit apartment windows glowing in the dark
 */
export const CompletedBuildingSvg: React.FC<CompletedBuildingSvgProps> = ({
  x = 85,
  y = 266,
  scale = 1,
}) => {
  const bodyFill = '#070A14';
  const wingFill = '#090D1A';
  const rimStroke = '#2B468F';
  const columnShade = '#0B1020';

  const renderWindow = (
    wx: number,
    wy: number,
    w: number,
    h: number,
    spec: FloorWindowSpec,
    key: string
  ) => {
    const isLit = spec.tone !== 'dark';
    const fill = TONE_FILL[spec.tone];
    return (
      <g key={key}>
        {/* Soft anime outer window bloom for lit rooms */}
        {isLit && (
          <rect
            x={wx - 3}
            y={wy - 3}
            width={w + 6}
            height={h + 6}
            rx="2"
            fill={fill}
            opacity={spec.tone === 'cool' ? 0.14 : 0.18}
          />
        )}
        <rect
          x={wx}
          y={wy}
          width={w}
          height={h}
          rx="1"
          fill={fill}
          opacity={spec.tone === 'cool' ? 0.72 : isLit ? 0.94 : 0.9}
        />
        {/* Subtle interior anime room divider or curtain */}
        {isLit && spec.hasSilhouette && (
          <path
            d={`M ${wx} ${wy} L ${wx + 8} ${wy} L ${wx + 5} ${wy + h} L ${wx} ${wy + h} Z`}
            fill="#1E1B18"
            opacity="0.45"
          />
        )}
        {/* Crisp window frame crossbars */}
        <line
          x1={wx + w / 2}
          y1={wy}
          x2={wx + w / 2}
          y2={wy + h}
          stroke={bodyFill}
          strokeWidth="1.6"
        />
        <line
          x1={wx}
          y1={wy + h * 0.56}
          x2={wx + w}
          y2={wy + h * 0.56}
          stroke={bodyFill}
          strokeWidth="1.4"
        />
        {/* Moonlit windowsill ledge */}
        <line
          x1={wx - 1}
          y1={wy + h + 1.5}
          x2={wx + w + 1}
          y2={wy + h + 1.5}
          stroke="#1E3063"
          strokeWidth="1.5"
        />
      </g>
    );
  };

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} aria-label="Lit multistorey completed building">
      {/* Rooftop Antenna & Red Aviation Beacon */}
      <line x1="66" y1="-26" x2="66" y2="12" stroke={rimStroke} strokeWidth="2" />
      <line x1="94" y1="-12" x2="94" y2="12" stroke={rimStroke} strokeWidth="1.5" />
      <circle cx="66" cy="-28" r="3" fill="#F87171" />
      <circle cx="66" cy="-28" r="8" fill="#F87171" opacity="0.24" />

      {/* Rooftop Mechanical Penthouse */}
      <rect x="44" y="10" width="76" height="24" fill={bodyFill} stroke={rimStroke} strokeWidth="1.4" />
      <rect x="136" y="18" width="28" height="16" fill={columnShade} stroke={rimStroke} strokeWidth="1.2" />

      {/* Rooftop Parapet Railing (Main Tower) */}
      <line x1="6" y1="24" x2="226" y2="24" stroke={rimStroke} strokeWidth="1.6" />
      {Array.from({ length: 12 }).map((_, i) => (
        <line
          key={`rail-${i}`}
          x1={10 + i * 19}
          y1="24"
          x2={10 + i * 19}
          y2="34"
          stroke={rimStroke}
          strokeWidth="1.2"
        />
      ))}

      {/* Main 7-Story Tower Silhouette */}
      <rect x="4" y="34" width="224" height="400" fill={bodyFill} />
      {/* Subtle architectural facade column ribs */}
      <rect x="48" y="34" width="6" height="330" fill={columnShade} />
      <rect x="136" y="34" width="6" height="330" fill={columnShade} />
      {/* Moonlit top & right edge rim highlight */}
      <polyline points="4,434 4,34 228,34 228,136" fill="none" stroke={rimStroke} strokeWidth="1.8" />

      {/* Right Recessed 5-Story Residential Wing */}
      <rect x="228" y="136" width="128" height="298" fill={wingFill} />
      <polyline points="228,136 356,136 356,434" fill="none" stroke={rimStroke} strokeWidth="1.6" />
      {/* Wing rooftop parapet */}
      <line x1="230" y1="128" x2="354" y2="128" stroke={rimStroke} strokeWidth="1.4" />
      {Array.from({ length: 7 }).map((_, i) => (
        <line
          key={`wrail-${i}`}
          x1={234 + i * 19}
          y1="128"
          x2={234 + i * 19}
          y2="136"
          stroke={rimStroke}
          strokeWidth="1.1"
        />
      ))}

      {/* Tower Windows (Floors 2..7) */}
      {TOWER_FLOORS.map((row, rIdx) => {
        const wy = 50 + rIdx * 52;
        return row.map((spec) => {
          const wx = 18 + spec.col * 40;
          return renderWindow(wx, wy, 26, 32, spec, `t-${rIdx}-${spec.col}`);
        });
      })}

      {/* Wing Windows + Subtle Balcony Railings (Floors 2..5) */}
      {WING_FLOORS.map((row, rIdx) => {
        const wy = 152 + rIdx * 54;
        return (
          <g key={`wing-floor-${rIdx}`}>
            {row.map((spec) => {
              const wx = 242 + spec.col * 37;
              return renderWindow(wx, wy, 24, 30, spec, `w-${rIdx}-${spec.col}`);
            })}
            {/* Sleek dark balcony handrail bar across floor */}
            <line
              x1="236"
              y1={wy + 35}
              x2="348"
              y2={wy + 35}
              stroke="#1E3168"
              strokeWidth="1.6"
            />
          </g>
        );
      })}

      {/* Ground Floor Lit Lobby Entrance & Awning */}
      <rect x="0" y="366" width="360" height="68" fill="#05070E" />
      {/* Lobby warm interior glow */}
      <rect x="114" y="378" width="96" height="56" fill="#FDE68A" opacity="0.22" />
      <rect x="122" y="384" width="36" height="50" fill="#FDE68A" opacity="0.72" />
      <rect x="166" y="384" width="36" height="50" fill="#FCD34D" opacity="0.64" />
      {/* Awning canopy casting subtle warm light */}
      <rect x="106" y="370" width="112" height="8" fill="#0E1730" stroke={rimStroke} strokeWidth="1.2" />
      {/* Left shopfront / utility bay window */}
      <rect x="22" y="386" width="64" height="34" fill="#60A5FA" opacity="0.32" />
      <line x1="54" y1="386" x2="54" y2="420" stroke={bodyFill} strokeWidth="2" />
      {/* Right wing ground service bay */}
      <rect x="246" y="386" width="84" height="48" fill="#0D1428" stroke="#1E3063" strokeWidth="1.2" />
      <rect x="256" y="394" width="26" height="14" fill="#FDE68A" opacity="0.5" />
    </g>
  );
};
