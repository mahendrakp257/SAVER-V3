import React, { useEffect, useId, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { getIntroStateAtTime, INTRO_TIMELINE, IntroFrameState } from '../../intro/timeline';
import { CompletedBuildingSvg } from './CompletedBuildingSvg';
import { IncompleteBuildingSvg } from './IncompleteBuildingSvg';
import { NightMoonSkySvg } from './NightMoonSkySvg';
import { SaverBrandSvg } from './SaverBrandSvg';
import { SpringSeasonSvg } from './SpringSeasonSvg';
import { StickmanLoaderSvg } from './StickmanLoaderSvg';
import { TataAceTruckSvg } from './TataAceTruckSvg';

interface IntroStageProps {
  frame: IntroFrameState;
  onFrame: (frame: IntroFrameState) => void;
  onComplete: () => void;
  onSkip: () => void;
  replayTrigger: number;
  isActive: boolean;
}

export const IntroStage: React.FC<IntroStageProps> = ({
  frame,
  onFrame,
  onComplete,
  onSkip,
  replayTrigger,
  isActive,
}) => {
  const clipId = useId();
  const completedRef = useRef(false);

  useEffect(() => {
    if (!isActive) return;

    completedRef.current = false;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      onFrame(getIntroStateAtTime(INTRO_TIMELINE.openStartMs));
      const timer = window.setTimeout(() => {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
      }, 700);
      return () => window.clearTimeout(timer);
    }

    onFrame(getIntroStateAtTime(0));
    let startTime: number | null = null;
    let rafId = 0;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const next = getIntroStateAtTime(elapsed);
      onFrame(next);

      if (next.isComplete) {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isActive, replayTrigger, onComplete, onFrame]);

  const phaseCaptions: Record<IntroFrameState['phase'], string> = {
    loading: 'Loading surplus packets from completed build',
    driving: 'Delivering across to the construction site',
    brandHold: 'SAVER — Moving surplus directly to active sites',
    dumping: 'Lifting truck bed at active construction site',
    falling: 'Dropping material boxes onto rising workspace',
    opening: 'Opening SAVER options',
    complete: 'Ready',
  };

  return (
    <section
      data-testid="intro-stage"
      data-phase={frame.phase}
      aria-label="SAVER animated introduction"
      className="fixed inset-0 z-10 flex flex-col justify-between overflow-hidden select-none origin-top"
      style={{
        opacity: frame.introStageOpacity,
        transform: `translate3d(0, ${frame.introStageUpPercent}%, 0) scale(${frame.introZoomScale})`,
        willChange: 'transform, opacity',
        pointerEvents: frame.interfaceRiseProgress > 0.65 ? 'none' : 'auto',
      }}
    >
      {/* Top Bar during intro */}
      <div
        className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10"
        style={{ opacity: Math.max(0, 1 - frame.interfaceRiseProgress * 1.6) }}
      >
        <div className="flex items-center gap-2.5">
          <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
            <path
              d="M 4 22 L 4 12 L 16 3 L 28 12 L 28 28 L 4 28 Z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <polygon points="10,17 16,11 22,17 22,24 10,24" fill="#93C5FD" />
          </svg>
          <span className="font-[family-name:var(--font-display)] text-lg font-extrabold tracking-[0.12em] text-white uppercase">
            SAVER
          </span>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="inline-flex items-center gap-2 rounded-md border border-white/20 bg-white/8 px-4 py-2 text-xs font-semibold tracking-wide text-white transition-colors hover:bg-white hover:text-[#080C1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
        >
          <span>Skip Intro</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Unified Zoomed-Out Spring Night World showing BOTH Buildings on the Same Page */}
      <div className="relative z-10 flex flex-1 items-end justify-center px-0">
        <svg
          viewBox="-30 80 1740 700"
          preserveAspectRatio="xMidYMax meet"
          className="h-full max-h-[86vh] w-full overflow-visible"
          role="img"
          aria-label="Animated spring night scene showing both the completed building on the left and the incomplete building on the right on the same page, with a truck carrying surplus packets, revealing a large SAVER brand mark, and dumping boxes onto the rising interface"
        >
          <defs>
            <clipPath id={clipId}>
              <rect
                x={INTRO_TIMELINE.saverStartX - 20}
                y="260"
                width={Math.max(0, frame.saverRevealClipX - (INTRO_TIMELINE.saverStartX - 20))}
                height="280"
              />
            </clipPath>
          </defs>

          {/* Realistic Moon & Quiet Night Stars with gentle parallax */}
          <NightMoonSkySvg
            moonX={840}
            moonY={175}
            parallaxX={frame.backgroundParallaxX}
          />

          {/* Spring Season Cherry Blossoms & Continuous Drifting Petals */}
          <SpringSeasonSvg elapsedMs={frame.elapsedMs} />

          {/* LEFT SIDE: Anime-lit Dark Multistorey Completed Building */}
          <CompletedBuildingSvg x={62} y={336} scale={0.84} />

          {/* CENTER SKY STAGE: Large Branded "SAVER" Lockup revealed as truck drives right & held briefly */}
          <g clipPath={`url(#${clipId})`}>
            <g
              transform={`translate(754, 412) scale(${frame.saverZoomScale}) translate(-324, -74)`}
            >
              <SaverBrandSvg x={0} y={0} scale={1.38} />
            </g>
          </g>

          {/* LEFT-CENTER: Stickman worker loading material packets from completed building */}
          <StickmanLoaderSvg
            x={386}
            y={644}
            scale={0.87}
            isLoading={frame.phase === 'loading'}
            cycleProgress={frame.loadingCycleProgress}
            loadedPacketCount={frame.loadedPacketCount}
          />

          {/* RIGHT SIDE: Incomplete Progress Building on the Same Page */}
          <IncompleteBuildingSvg x={1145} y={455} scale={0.92} />

          {/* Compact Tata Ace Mini-Truck driving from left building to right building */}
          <TataAceTruckSvg
            x={frame.truckX}
            y={599}
            scale={0.68}
            wheelRotationDeg={frame.wheelRotationDeg}
            dumpTiltDeg={frame.dumpTiltDeg}
            loadedPacketCount={frame.loadedPacketCount}
            dumpedProgress={frame.dumpedProgress}
          />

          {/* Continuous Edge-to-Edge Midnight Road Datum Plane */}
          <rect x="-1200" y="700" width="4080" height="400" fill="#04050A" />
          <line x1="-1200" y1="700" x2="2880" y2="700" stroke="#223670" strokeWidth="1.5" />
          <g stroke="rgba(255,255,255,0.13)" strokeWidth="2" strokeDasharray="24 22">
            <line x1="-600" y1="734" x2="2280" y2="734" />
          </g>
        </svg>
      </div>

      {/* Bottom Progress & Caption Strip */}
      <div
        className="relative z-10 flex items-center justify-between px-6 pb-6 sm:px-10"
        style={{ opacity: Math.max(0, 1 - frame.interfaceRiseProgress * 2.2) }}
      >
        <p className="text-xs font-medium tracking-wide text-white/80">
          {phaseCaptions[frame.phase]}
        </p>

        <div className="flex items-center gap-3">
          <div
            className="h-1 w-28 overflow-hidden rounded-full bg-white/20"
            role="progressbar"
            aria-label="Intro animation progress"
            aria-valuenow={Math.round((frame.elapsedMs / INTRO_TIMELINE.openEndMs) * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full bg-white transition-none"
              style={{
                width: `${Math.min(100, (frame.elapsedMs / INTRO_TIMELINE.openEndMs) * 100)}%`,
              }}
            />
          </div>
          {frame.phase !== 'loading' && (
            <button
              type="button"
              onClick={onSkip}
              aria-label="Continue to SAVER options"
              className="text-xs font-semibold text-white/85 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
            >
              Continue
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
