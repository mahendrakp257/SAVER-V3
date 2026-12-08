import React from 'react';

interface SaverBrandSvgProps {
  x?: number;
  y?: number;
  scale?: number;
}

/**
 * Flagship company-grade SAVER brand lockup:
 * geometric architectural roof-and-block emblem + crisp Outfit ExtraBold wordmark
 * (ensuring an unmistakable uppercase R), layered depth shadow, and precision accent rule.
 */
export const SaverBrandSvg: React.FC<SaverBrandSvgProps> = ({
  x = 625,
  y = 576,
  scale = 0.94,
}) => {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} aria-label="SAVER brand mark">
      {/* Geometric Architectural Emblem (Roof + Recovered Block) */}
      <g transform="translate(0, 6)">
        <path
          d="M 4 54 L 4 28 L 36 4 L 68 28 L 68 72 L 4 72 Z"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
        <polygon points="20,40 36,24 52,40 52,60 20,60" fill="#93C5FD" />
        <line x1="36" y1="24" x2="36" y2="60" stroke="#080D1F" strokeWidth="3" />
        <line x1="20" y1="42" x2="52" y2="42" stroke="#080D1F" strokeWidth="2.5" />
      </g>

      {/* Subtle architectural shadow layer for depth */}
      <text
        x="90"
        y="76"
        fill="#04060E"
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: '84px',
          fontWeight: 800,
          letterSpacing: '0.11em',
        }}
      >
        SAVER
      </text>

      {/* Primary Crisp White Branded Wordmark */}
      <text
        x="86"
        y="72"
        fill="#FFFFFF"
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: '84px',
          fontWeight: 800,
          letterSpacing: '0.11em',
        }}
      >
        SAVER
      </text>

      {/* Precision Brand Underline Bar + Sky Accent Segment */}
      <rect x="86" y="86" width="380" height="4" rx="2" fill="rgba(255,255,255,0.28)" />
      <rect x="86" y="86" width="132" height="4" rx="2" fill="#93C5FD" />

      {/* Descriptor Rule */}
      <text
        x="88"
        y="106"
        fill="rgba(255,255,255,0.82)"
        style={{
          fontFamily: 'var(--font-sans)',
          fontSize: '11.5px',
          fontWeight: 700,
          letterSpacing: '0.32em',
        }}
      >
        SURPLUS TO STRUCTURE
      </text>
    </g>
  );
};
