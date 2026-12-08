export type IntroPhase =
  | 'loading'
  | 'driving'
  | 'brandHold'
  | 'dumping'
  | 'falling'
  | 'opening'
  | 'complete';

export interface IntroTimelineConfig {
  loadingEndMs: number;
  drivingEndMs: number;
  brandHoldEndMs: number;
  dumpStartMs: number;
  standPauseEndMs: number;
  fallStartMs: number;
  fallEndMs: number;
  openStartMs: number;
  openEndMs: number;
  viewWidth: number;
  truckStartX: number;
  truckEndX: number;
  saverStartX: number;
  saverEndX: number;
  maxDumpTiltDeg: number;
  packetCount: number;
}

/**
 * Unified Zoomed-Out Single-Page Intro World (viewWidth = 1680):
 * Both the Completed Building (left) and Incomplete Building (right) appear on the same screen.
 * - loading (0..1800): Stickman loads surplus packets into compact truck beside Completed Building
 * - driving (1800..3700): Truck drives right toward Incomplete Building while background keeps running & large SAVER reveals
 * - brandHold (3700..4400): Large SAVER brand stays clearly visible for 700ms before dumping
 * - dumping (4400..4950): Directly lifts truck rear bed in front of Incomplete Building
 * - falling (4950..6950): Closed material boxes fall onto rising workspace as intro zooms upward
 * - opening (6950..8350): Landed boxes open into interactive SAVER options while intro zooms off-screen
 */
export const INTRO_TIMELINE: IntroTimelineConfig = {
  loadingEndMs: 1800,
  drivingEndMs: 3700,
  brandHoldEndMs: 4400,
  dumpStartMs: 4400,
  standPauseEndMs: 4460,
  fallStartMs: 4950,
  fallEndMs: 6950,
  openStartMs: 6950,
  openEndMs: 8350,
  viewWidth: 1680,
  truckStartX: 438,
  truckEndX: 1015,
  saverStartX: 420,
  saverEndX: 1090,
  maxDumpTiltDeg: 38,
  packetCount: 5,
};

export interface IntroFrameState {
  elapsedMs: number;
  phase: IntroPhase;
  phaseProgress: number;
  loadingCycle: number;
  loadingCycleProgress: number;
  loadedPacketCount: number;
  wheelRotationDeg: number;
  truckX: number;
  cameraX: number;
  backgroundParallaxX: number;
  saverRevealRatio: number;
  saverRevealClipX: number;
  saverZoomScale: number;
  dumpTiltDeg: number;
  dumpedProgress: number;
  interfaceRiseProgress: number;
  introStageUpPercent: number;
  introZoomScale: number;
  introStageOpacity: number;
  boxesFallProgress: number;
  boxesOpenProgress: number;
  chromeRevealProgress: number;
  isComplete: boolean;
}

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function getIntroStateAtTime(
  rawElapsedMs: number,
  config: IntroTimelineConfig = INTRO_TIMELINE
): IntroFrameState {
  const elapsedMs = Math.max(0, rawElapsedMs);

  let phase: IntroPhase = 'loading';
  let phaseProgress = 0;

  if (elapsedMs < config.loadingEndMs) {
    phase = 'loading';
    phaseProgress = clamp01(elapsedMs / config.loadingEndMs);
  } else if (elapsedMs < config.drivingEndMs) {
    phase = 'driving';
    phaseProgress = clamp01(
      (elapsedMs - config.loadingEndMs) / (config.drivingEndMs - config.loadingEndMs)
    );
  } else if (elapsedMs < config.brandHoldEndMs) {
    phase = 'brandHold';
    phaseProgress = clamp01(
      (elapsedMs - config.drivingEndMs) / (config.brandHoldEndMs - config.drivingEndMs)
    );
  } else if (elapsedMs < config.fallStartMs) {
    phase = 'dumping';
    phaseProgress = clamp01(
      (elapsedMs - config.dumpStartMs) / (config.fallStartMs - config.dumpStartMs)
    );
  } else if (elapsedMs < config.openStartMs) {
    phase = 'falling';
    phaseProgress = clamp01(
      (elapsedMs - config.fallStartMs) / (config.openStartMs - config.fallStartMs)
    );
  } else if (elapsedMs < config.openEndMs) {
    phase = 'opening';
    phaseProgress = clamp01(
      (elapsedMs - config.openStartMs) / (config.openEndMs - config.openStartMs)
    );
  } else {
    phase = 'complete';
    phaseProgress = 1;
  }

  // Stickman loading cycles beside Completed Building
  const loadingProgress = clamp01(elapsedMs / config.loadingEndMs);
  const rawCyclePos = loadingProgress * config.packetCount;
  const loadingCycle = Math.min(config.packetCount - 1, Math.floor(rawCyclePos));
  const loadingCycleProgress = elapsedMs >= config.loadingEndMs ? 1 : rawCyclePos - loadingCycle;
  const loadedPacketCount =
    elapsedMs >= config.loadingEndMs
      ? config.packetCount
      : Math.min(config.packetCount, Math.floor(rawCyclePos + 0.35));

  // Truck drives across the same wide page from Completed Building (left) to Incomplete Building (right)
  const driveT = clamp01(
    (elapsedMs - config.loadingEndMs) / (config.drivingEndMs - config.loadingEndMs)
  );
  const truckX =
    config.truckStartX + (config.truckEndX - config.truckStartX) * easeInOutCubic(driveT);

  const distanceTraveled = truckX - config.truckStartX;
  const wheelRotationDeg = (distanceTraveled / 115) * 360;

  // Both buildings stay framed together on the same page; background stars gently drift as truck moves
  const cameraX = 0;
  const backgroundParallaxX = -driveT * 26;

  // Large SAVER brand reveals across center stage as truck moves right, then holds steady during brandHold
  const saverRevealRatio = easeOutCubic(clamp01((driveT - 0.06) / 0.88));
  const saverSpan = Math.max(1, config.saverEndX - config.saverStartX);
  const saverRevealClipX = config.saverStartX + saverSpan * saverRevealRatio;
  const saverZoomScale = 0.88 + 0.12 * saverRevealRatio;

  // Directly after brandHoldEndMs, truck lifts its hydraulic flatbed in front of Incomplete Building
  let dumpTiltDeg = 0;
  if (elapsedMs >= config.standPauseEndMs && elapsedMs < config.openEndMs) {
    if (elapsedMs < config.fallStartMs + 250) {
      const liftT = clamp01(
        (elapsedMs - config.standPauseEndMs) / (config.fallStartMs + 250 - config.standPauseEndMs)
      );
      dumpTiltDeg = config.maxDumpTiltDeg * easeOutCubic(liftT);
    } else if (elapsedMs < config.openStartMs + 300) {
      dumpTiltDeg = config.maxDumpTiltDeg;
    } else {
      const lowerT = clamp01(
        (elapsedMs - (config.openStartMs + 300)) / (config.openEndMs - (config.openStartMs + 300))
      );
      dumpTiltDeg = config.maxDumpTiltDeg * (1 - easeInOutCubic(lowerT));
    }
  }

  // Packets slide out of the tilted truck bed as boxes fall onto the rising interface
  const dumpedProgress = clamp01(
    (elapsedMs - config.fallStartMs) / (config.fallEndMs - config.fallStartMs)
  );

  // During 'falling': interface slowly rises (0 -> 1) while closed boxes drop onto it (0 -> 1)
  const fallRaw = clamp01(
    (elapsedMs - config.fallStartMs) / (config.fallEndMs - config.fallStartMs)
  );
  const interfaceRiseProgress = easeInOutCubic(fallRaw);
  const boxesFallProgress = fallRaw;

  // Intro stage lifts upward and zooms off-screen cleanly as boxes open into options
  const openRaw = clamp01(
    (elapsedMs - config.openStartMs) / (config.openEndMs - config.openStartMs)
  );
  const boxesOpenProgress = easeOutCubic(openRaw);
  const introStageUpPercent =
    -(interfaceRiseProgress * 52 + easeInOutCubic(openRaw) * 54);

  const settleZoomT = clamp01(elapsedMs / config.drivingEndMs);
  const baseSceneScale = 1.03 - 0.03 * easeInOutCubic(settleZoomT);
  const zoomOffT = clamp01(
    (elapsedMs - config.fallStartMs) / (config.openEndMs - config.fallStartMs)
  );
  const introZoomScale = baseSceneScale - 0.2 * easeInOutCubic(zoomOffT);
  const introStageOpacity = 1 - easeInOutCubic(clamp01((openRaw - 0.52) / 0.48));

  const chromeRevealProgress = easeOutCubic(clamp01((openRaw - 0.1) / 0.85));

  return {
    elapsedMs,
    phase,
    phaseProgress,
    loadingCycle,
    loadingCycleProgress,
    loadedPacketCount,
    wheelRotationDeg,
    truckX,
    cameraX,
    backgroundParallaxX,
    saverRevealRatio,
    saverRevealClipX,
    saverZoomScale,
    dumpTiltDeg,
    dumpedProgress,
    interfaceRiseProgress,
    introStageUpPercent,
    introZoomScale,
    introStageOpacity,
    boxesFallProgress,
    boxesOpenProgress,
    chromeRevealProgress,
    isComplete: elapsedMs >= config.openEndMs,
  };
}
