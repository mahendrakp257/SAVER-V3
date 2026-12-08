import React, { useId } from 'react';

interface IncompleteBuildingSvgProps {
  x?: number;
  y?: number;
  scale?: number;
}

/**
 * Incomplete under-construction building silhouette inspired directly by Image 2,
 * using true SVG mask cutouts so the Egyptian Blue sky shines cleanly through
 * the exposed roof trusses, framed windows, doorway, and open garage bay.
 */
export const IncompleteBuildingSvg: React.FC<IncompleteBuildingSvgProps> = ({
  x = 1020,
  y = 410,
  scale = 1.09,
}) => {
  const maskId = useId();
  const fill = '#070A13';
  const rim = '#2C4690';

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} aria-label="Incomplete building under construction">
      <defs>
        <mask id={maskId}>
          <rect x="-30" y="0" width="600" height="280" fill="white" />
          {/* Open Roof Truss Region Cutout */}
          <polygon
            points="146,130 218,52 402,118 476,78 402,132 208,132"
            fill="black"
          />
          {/* Left Wing Framed Window Openings */}
          <rect x="46" y="168" width="22" height="44" fill="black" />
          <rect x="116" y="162" width="66" height="48" fill="black" />
          {/* Center Unfinished Doorway Opening */}
          <rect x="234" y="164" width="38" height="78" fill="black" />
          {/* Right Open Garage Framing Bay */}
          <rect x="358" y="156" width="112" height="106" fill="black" />
        </mask>
      </defs>

      {/* Subtle warm night construction work-lamp inside open bay & window */}
      <circle cx="414" cy="186" r="56" fill="#FDE68A" opacity="0.1" />
      <circle cx="414" cy="164" r="5" fill="#FDE68A" opacity="0.9" />
      <rect x="122" y="168" width="52" height="36" fill="#F59E0B" opacity="0.12" />

      {/* Main framed lower walls silhouette with transparent cutouts */}
      <path
        mask={`url(#${maskId})`}
        d="
          M 22 266
          L 22 154
          L 14 154
          L 14 146
          L 132 58
          L 208 112
          L 208 130
          L 396 130
          L 486 72
          L 542 130
          L 534 134
          L 534 266
          Z
        "
        fill={fill}
        stroke={rim}
        strokeWidth="1.8"
      />

      {/* Studs & framing members inside cutouts */}
      <g fill={fill} stroke={rim} strokeWidth="0.9">
        <rect x="132" y="162" width="5" height="48" />
        <rect x="158" y="162" width="5" height="48" />
        <rect x="116" y="184" width="66" height="4" />
        <rect x="242" y="164" width="6" height="78" />
        <rect x="394" y="156" width="6" height="106" />
        <rect x="436" y="156" width="6" height="106" />
        <rect x="358" y="156" width="112" height="8" />
      </g>

      {/* Exposed Criss-Cross Roof Trusses with moonlit rim highlight */}
      <g stroke={rim} strokeLinecap="round" strokeLinejoin="round">
        <polyline points="134,132 214,48 318,92 486,72 540,128" fill="none" strokeWidth="4.2" />
        <polyline points="154,132 238,60 342,98 472,82" fill="none" strokeWidth="3" />
        <line x1="132" y1="132" x2="534" y2="132" strokeWidth="4.5" />

        <line x1="176" y1="90" x2="176" y2="132" strokeWidth="2.8" />
        <line x1="202" y1="64" x2="202" y2="132" strokeWidth="2.8" />
        <line x1="230" y1="58" x2="230" y2="132" strokeWidth="2.8" />
        <line x1="260" y1="70" x2="260" y2="132" strokeWidth="2.8" />
        <line x1="292" y1="82" x2="292" y2="132" strokeWidth="2.8" />
        <line x1="324" y1="92" x2="324" y2="132" strokeWidth="2.8" />
        <line x1="358" y1="88" x2="358" y2="132" strokeWidth="2.8" />
        <line x1="392" y1="84" x2="392" y2="132" strokeWidth="2.8" />
        <line x1="426" y1="80" x2="426" y2="132" strokeWidth="2.8" />
        <line x1="460" y1="76" x2="460" y2="132" strokeWidth="2.8" />

        <line x1="152" y1="132" x2="176" y2="90" strokeWidth="2.2" />
        <line x1="176" y1="132" x2="202" y2="64" strokeWidth="2.2" />
        <line x1="202" y1="132" x2="230" y2="58" strokeWidth="2.2" />
        <line x1="230" y1="132" x2="260" y2="70" strokeWidth="2.2" />
        <line x1="260" y1="132" x2="292" y2="82" strokeWidth="2.2" />
        <line x1="292" y1="132" x2="324" y2="92" strokeWidth="2.2" />
        <line x1="324" y1="132" x2="358" y2="88" strokeWidth="2.2" />
        <line x1="358" y1="132" x2="392" y2="84" strokeWidth="2.2" />
        <line x1="392" y1="132" x2="426" y2="80" strokeWidth="2.2" />
        <line x1="426" y1="132" x2="460" y2="76" strokeWidth="2.2" />
        <line x1="460" y1="132" x2="486" y2="72" strokeWidth="2.2" />
        <line x1="486" y1="72" x2="510" y2="132" strokeWidth="2.2" />
      </g>

      {/* Roof Worker Silhouette #1 */}
      <g transform="translate(64, 72)" fill={fill} stroke={rim} strokeWidth="1.2">
        <circle cx="14" cy="8" r="4.5" />
        <path d="M 10 13 L 18 16 L 15 30 L 8 30 L 6 42 L 2 41 L 5 26 L 9 14 Z" />
        <path d="M 16 17 L 26 24 L 24 27 L 14 21 Z" />
      </g>

      {/* Roof Worker Silhouette #2 */}
      <g transform="translate(108, 36)" fill={fill} stroke={rim} strokeWidth="1.2">
        <circle cx="16" cy="7" r="4.5" />
        <path d="M 12 12 L 20 15 L 18 28 L 22 40 L 17 41 L 13 30 L 8 40 L 4 38 L 9 24 Z" />
        <path d="M 18 15 L 30 19 L 28 23 L 16 19 Z" />
      </g>

      {/* Gravel / Material Base Mound at front-left foundation */}
      <path d="M -22 266 Q -2 246 18 250 Q 34 242 54 266 Z" fill="#131C36" stroke={rim} strokeWidth="1.2" />

      {/* Right yard pile & worker with shovel */}
      <path d="M 426 266 Q 456 232 486 240 Q 512 238 532 266 Z" fill="#131C36" stroke={rim} strokeWidth="1.2" />
      <g transform="translate(534, 212)" fill={fill} stroke={rim} strokeWidth="1.1">
        <circle cx="10" cy="7" r="4.2" />
        <path d="M 6 12 L 14 12 L 15 32 L 18 54 L 13 54 L 10 34 L 7 54 L 2 54 L 5 32 Z" />
        <line x1="4" y1="22" x2="-10" y2="46" stroke={rim} strokeWidth="2.5" />
      </g>
    </g>
  );
};
