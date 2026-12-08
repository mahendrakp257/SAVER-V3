import React from 'react';

interface StickmanLoaderSvgProps {
  x?: number;
  y?: number;
  scale?: number;
  isLoading: boolean;
  cycleProgress: number;
  loadedPacketCount: number;
}

/**
 * Small dark stick-like worker figure (matching Image 2 silhouette color)
 * standing in front of the completed building and loading small material packets
 * onto the waiting Tata Ace mini-truck.
 */
export const StickmanLoaderSvg: React.FC<StickmanLoaderSvgProps> = ({
  x = 442,
  y = 636,
  scale = 1,
  isLoading,
  cycleProgress,
  loadedPacketCount,
}) => {
  const fill = '#3B5CC2';
  const packetFill = '#101A3B';
  const packetStroke = '#93C5FD';

  // Compute articulated pose during loading cycle
  let leanDeg = 0;
  let workerOffsetX = 0;
  let armAngleDeg = 15;
  let holdingPacket = false;
  let packetRelX = 14;
  let packetRelY = 20;

  if (isLoading) {
    if (cycleProgress < 0.35) {
      // Reach left/down to pick up packet from stack
      const t = cycleProgress / 0.35;
      leanDeg = -28 * Math.sin(t * Math.PI);
      workerOffsetX = -6 * Math.sin(t * Math.PI);
      armAngleDeg = -65 * Math.sin(t * Math.PI);
      holdingPacket = t > 0.65;
      packetRelX = -14;
      packetRelY = 34;
    } else if (cycleProgress < 0.72) {
      // Turn & walk slightly right toward the truck flatbed carrying packet
      const t = (cycleProgress - 0.35) / 0.37;
      leanDeg = 10 * t;
      workerOffsetX = 18 * t;
      armAngleDeg = -35 - 45 * t;
      holdingPacket = true;
      packetRelX = 15;
      packetRelY = 18 - 12 * t;
    } else {
      // Lift and toss/place packet onto truck bed
      const t = (cycleProgress - 0.72) / 0.28;
      leanDeg = 12 * (1 - t);
      workerOffsetX = 18 * (1 - t);
      armAngleDeg = -80 + 90 * t;
      holdingPacket = t < 0.45;
      packetRelX = 18 + 16 * t;
      packetRelY = 6 - 10 * t;
    }
  }

  // Remaining packets waiting in the ground stack beside completed building
  const remainingPackets = Math.max(0, 5 - loadedPacketCount);
  const stackPositions = [
    { px: -22, py: 52 },
    { px: -4, py: 52 },
    { px: -22, py: 40 },
    { px: -4, py: 40 },
    { px: -13, py: 28 },
  ];

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} aria-label="Worker loading material packets">
      {/* Ground stack of small material packets ready to load */}
      {stackPositions.slice(0, remainingPackets).map((pos, idx) => (
        <rect
          key={idx}
          x={pos.px}
          y={pos.py}
          width="16"
          height="10"
          rx="1.5"
          fill={packetFill}
          stroke={packetStroke}
          strokeWidth="1.2"
        />
      ))}

      {/* Stick-like worker silhouette */}
      <g transform={`translate(${12 + workerOffsetX}, 4)`}>
        {/* Legs */}
        <line
          x1="0"
          y1="34"
          x2={isLoading ? -8 - workerOffsetX * 0.2 : -7}
          y2="60"
          stroke={fill}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <line
          x1="0"
          y1="34"
          x2={isLoading ? 8 + workerOffsetX * 0.2 : 7}
          y2="60"
          stroke={fill}
          strokeWidth="4.2"
          strokeLinecap="round"
        />

        {/* Upper torso + head + hard-hat + arms pivoting from hip */}
        <g transform={`rotate(${leanDeg}, 0, 34)`}>
          {/* Torso */}
          <line
            x1="0"
            y1="34"
            x2="0"
            y2="13"
            stroke={fill}
            strokeWidth="4.8"
            strokeLinecap="round"
          />
          {/* Head & subtle hard hat brim */}
          <circle cx="0" cy="6" r="5.5" fill={fill} />
          <path d="M -7 4 Q 0 -3 7 4 L 8 6 L -7 6 Z" fill={fill} />

          {/* Arms */}
          <g transform={`translate(0, 17) rotate(${armAngleDeg})`}>
            <line
              x1="0"
              y1="0"
              x2="16"
              y2="4"
              stroke={fill}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* Carried packet while moving to truck */}
        {holdingPacket && (
          <rect
            x={packetRelX}
            y={packetRelY}
            width="18"
            height="11"
            rx="1.5"
            fill={packetFill}
            stroke={packetStroke}
            strokeWidth="1.2"
          />
        )}
      </g>
    </g>
  );
};
