import React from 'react';

interface TataAceTruckSvgProps {
  x: number;
  y?: number;
  scale?: number;
  wheelRotationDeg?: number;
  dumpTiltDeg?: number;
  loadedPacketCount?: number;
  dumpedProgress?: number;
}

/**
 * Tata Ace Gold XL mini-truck silhouette matching Image 3's proportions,
 * rendered in the dark silhouette palette of Image 2 (#090C12),
 * with rotating wheels, hydraulic tilting flatbed, and material packets.
 */
export const TataAceTruckSvg: React.FC<TataAceTruckSvgProps> = ({
  x,
  y = 530,
  scale = 1.15,
  wheelRotationDeg = 0,
  dumpTiltDeg = 0,
  loadedPacketCount = 0,
  dumpedProgress = 0,
}) => {
  const maskId = React.useId();
  const fill = '#070A13';
  const detail = '#2E4994';
  const packetFill = '#101A3B';
  const packetStroke = '#60A5FA';

  const packets = [
    { bx: 18, by: 58, w: 24, h: 14 },
    { bx: 45, by: 58, w: 24, h: 14 },
    { bx: 72, by: 58, w: 24, h: 14 },
    { bx: 31, by: 43, w: 24, h: 14 },
    { bx: 59, by: 43, w: 24, h: 14 },
  ];

  const renderWheel = (cx: number, cy: number) => (
    <g transform={`translate(${cx}, ${cy})`}>
      <circle cx="0" cy="0" r="20" fill={fill} stroke={detail} strokeWidth="1.5" />
      <circle cx="0" cy="0" r="11" fill="none" stroke={detail} strokeWidth="2.2" />
      <g transform={`rotate(${wheelRotationDeg})`}>
        <circle cx="0" cy="0" r="4.5" fill={detail} />
        <line x1="-9" y1="0" x2="9" y2="0" stroke={detail} strokeWidth="2" />
        <line x1="0" y1="-9" x2="0" y2="9" stroke={detail} strokeWidth="2" />
      </g>
    </g>
  );

  // Hydraulic cylinder extension calculation when tilting
  const tiltRad = (dumpTiltDeg * Math.PI) / 180;
  const pistonTopX = 16 + Math.cos(-tiltRad) * 76 - Math.sin(-tiltRad) * (-8);
  const pistonTopY = 104 + Math.sin(-tiltRad) * 76 + Math.cos(-tiltRad) * (-8);

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} aria-label="Material delivery mini truck">
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="240" height="160" fill="white" />
          {/* Characteristic Tata Ace Side Window Cutout */}
          <path
            d="
              M 140 26
              L 178 26
              L 202 68
              L 164 68
              Q 154 68 150 61
              L 140 61
              Z
            "
            fill="black"
          />
        </mask>
      </defs>

      {/* Soft Night Headlight Beam */}
      <polygon
        points="226,86 355,66 355,138 226,97"
        fill="#FDE68A"
        opacity="0.11"
      />

      {/* Hydraulic Lift Arm (visible when bed tilts) */}
      {dumpTiltDeg > 0.5 && (
        <g stroke={detail} strokeLinecap="round">
          <line x1="76" y1="112" x2={pistonTopX} y2={pistonTopY} strokeWidth="5" />
          <line x1="76" y1="112" x2={pistonTopX} y2={pistonTopY} stroke="#60A5FA" strokeWidth="2" />
        </g>
      )}

      {/* Tilting Flatbed Cargo Tray + Loaded Packets */}
      <g transform={`rotate(${-dumpTiltDeg}, 16, 104)`}>
        {/* Packets sitting inside the truck bed before/during dump */}
        {packets.map((pkt, index) => {
          if (index >= loadedPacketCount) return null;
          const stagger = index * 0.11;
          const slideT = Math.max(0, Math.min(1, (dumpedProgress - stagger) / 0.52));
          if (slideT >= 1) return null;
          const slideX = -slideT * 78;
          const slideY = slideT * slideT * 26;
          return (
            <g
              key={index}
              transform={`translate(${pkt.bx + slideX}, ${pkt.by + slideY}) rotate(${-slideT * 28})`}
            >
              <rect
                x="0"
                y="0"
                width={pkt.w}
                height={pkt.h}
                rx="2"
                fill={packetFill}
                stroke={packetStroke}
                strokeWidth="1.5"
              />
              <line x1="6" y1="0" x2="6" y2={pkt.h} stroke={packetStroke} strokeWidth="1.1" />
              <line x1={pkt.w - 6} y1="0" x2={pkt.w - 6} y2={pkt.h} stroke={packetStroke} strokeWidth="1.1" />
            </g>
          );
        })}

        {/* Ribbed Dropside Cargo Bed Silhouette */}
        <path
          d="
            M 6 72
            L 124 72
            L 124 104
            L 4 104
            L 4 75
            Q 4 72 6 72
            Z
          "
          fill={fill}
          stroke={detail}
          strokeWidth="1.6"
        />
        <line x1="10" y1="81" x2="119" y2="81" stroke={detail} strokeWidth="1.5" />
        <line x1="10" y1="89" x2="119" y2="89" stroke={detail} strokeWidth="1.5" />
        <line x1="10" y1="97" x2="119" y2="97" stroke={detail} strokeWidth="1.5" />
        <rect x="2" y="72" width="5" height="32" fill={fill} stroke={detail} strokeWidth="1.2" />
        {/* Tail-lamp warm red dot */}
        <rect x="2" y="96" width="4" height="6" rx="1" fill="#F87171" opacity="0.9" />
      </g>

      {/* Packets sliding off the tilted rear tailgate and falling downward toward the rising interface */}
      {packets.map((pkt, index) => {
        const stagger = index * 0.12;
        const slideT = Math.max(0, Math.min(1, (dumpedProgress - stagger) / 0.45));
        if (slideT <= 0.3) return null;
        const dropT = Math.min(1, (slideT - 0.3) / 0.7);
        const curX = -14 - dropT * (22 + index * 12);
        const curY = 82 + dropT * dropT * 210;
        const rot = -24 - dropT * (18 + (index % 2 === 0 ? 12 : -8));
        const fadeOut = dropT > 0.75 ? Math.max(0, 1 - (dropT - 0.75) / 0.25) : 1;
        return (
          <g
            key={`dumped-${index}`}
            transform={`translate(${curX}, ${curY}) rotate(${rot})`}
            opacity={fadeOut}
          >
            <rect
              x="0"
              y="0"
              width={pkt.w}
              height={pkt.h}
              rx="2"
              fill={packetFill}
              stroke={packetStroke}
              strokeWidth="1.5"
            />
            <line x1="6" y1="0" x2="6" y2={pkt.h} stroke={packetStroke} strokeWidth="1.1" />
            <line x1={pkt.w - 6} y1="0" x2={pkt.w - 6} y2={pkt.h} stroke={packetStroke} strokeWidth="1.1" />
          </g>
        );
      })}

      {/* Underbody Chassis Frame & Cylindrical Air/Fuel Tank */}
      <rect x="20" y="104" width="112" height="12" fill={fill} />
      <rect x="64" y="114" width="44" height="15" rx="6" fill={fill} stroke={detail} strokeWidth="1.3" />
      <line x1="72" y1="115" x2="72" y2="128" stroke={detail} strokeWidth="1.5" />
      <line x1="98" y1="115" x2="98" y2="128" stroke={detail} strokeWidth="1.5" />

      {/* Tata Ace Gold XL Cab Silhouette with transparent side window */}
      <path
        mask={`url(#${maskId})`}
        d="
          M 128 118
          L 128 30
          Q 128 14 142 12
          L 186 12
          Q 198 12 204 26
          L 225 76
          L 228 96
          L 226 118
          L 208 118
          A 25 25 0 0 0 158 118
          Z
        "
        fill={fill}
        stroke={detail}
        strokeWidth="1.8"
      />

      {/* Front Bumper Chin & Wheel Arches */}
      <path
        d="M 148 126 A 26 26 0 0 1 206 126 L 230 124 L 230 104 L 222 104 L 222 120 L 148 120 Z"
        fill={fill}
        stroke={detail}
        strokeWidth="1.4"
      />
      <path d="M 16 126 A 25 25 0 0 1 66 126 L 62 110 L 20 110 Z" fill={fill} />

      {/* Windshield Edge Glint & Wing Mirror Silhouette */}
      <path d="M 191 22 L 214 68" stroke={detail} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M 186 64 L 198 64 L 198 44 L 207 44 L 207 62 L 198 66 Z" fill={fill} stroke={detail} strokeWidth="1.2" />
      {/* Warm Lit Headlight */}
      <polygon points="214,82 226,86 226,95 212,94" fill="#FDE68A" />

      {/* Rear & Front Wheels */}
      {renderWheel(41, 128)}
      {renderWheel(182, 128)}
    </g>
  );
};
