import test from 'node:test';
import assert from 'node:assert/strict';
import { getIntroStateAtTime, INTRO_TIMELINE } from './timeline';

test('starts zoomed out with both buildings on the same screen and SAVER hidden', () => {
  const start = getIntroStateAtTime(0);
  assert.equal(start.phase, 'loading');
  assert.equal(start.cameraX, 0);
  assert.equal(start.saverRevealRatio, 0);
  assert.equal(start.boxesFallProgress, 0);
  assert.equal(start.boxesOpenProgress, 0);
  assert.equal(start.isComplete, false);
});

test('driving moves truck toward incomplete building while revealing large SAVER and keeping background parallax running', () => {
  const midDrive = getIntroStateAtTime(
    (INTRO_TIMELINE.loadingEndMs + INTRO_TIMELINE.drivingEndMs) / 2
  );
  assert.equal(midDrive.phase, 'driving');
  assert.ok(midDrive.truckX > INTRO_TIMELINE.truckStartX);
  assert.ok(midDrive.truckX < INTRO_TIMELINE.truckEndX);
  assert.ok(midDrive.saverRevealRatio > 0.2 && midDrive.saverRevealRatio < 1);
  assert.ok(midDrive.backgroundParallaxX < 0);
});

test('large SAVER stays visible for a brief hold before directly starting the dumping process', () => {
  const midHold = getIntroStateAtTime(
    (INTRO_TIMELINE.drivingEndMs + INTRO_TIMELINE.brandHoldEndMs) / 2
  );
  assert.equal(midHold.phase, 'brandHold');
  assert.equal(midHold.cameraX, 0);
  assert.equal(midHold.truckX, INTRO_TIMELINE.truckEndX);
  assert.equal(midHold.saverRevealRatio, 1);
  assert.equal(midHold.saverZoomScale, 1);
  assert.equal(midHold.dumpTiltDeg, 0);
  assert.equal(midHold.boxesFallProgress, 0);
});

test('truck lifts backside directly after hold, then boxes fall onto rising interface BEFORE opening', () => {
  const lifting = getIntroStateAtTime(INTRO_TIMELINE.fallStartMs - 50);
  assert.equal(lifting.phase, 'dumping');
  assert.ok(lifting.dumpTiltDeg > 20);
  assert.equal(lifting.boxesFallProgress, 0);
  assert.equal(lifting.boxesOpenProgress, 0);

  const midFall = getIntroStateAtTime((INTRO_TIMELINE.fallStartMs + INTRO_TIMELINE.fallEndMs) / 2);
  assert.equal(midFall.phase, 'falling');
  assert.ok(midFall.boxesFallProgress > 0 && midFall.boxesFallProgress < 1);
  assert.ok(midFall.interfaceRiseProgress > 0 && midFall.interfaceRiseProgress < 1);
  assert.equal(midFall.boxesOpenProgress, 0);
});

test('after all boxes fall onto the interface, boxes open to reveal app options and intro zooms off', () => {
  const startOpen = getIntroStateAtTime(INTRO_TIMELINE.openStartMs);
  assert.equal(startOpen.boxesFallProgress, 1);
  assert.equal(startOpen.interfaceRiseProgress, 1);
  assert.equal(startOpen.boxesOpenProgress, 0);

  const midOpen = getIntroStateAtTime((INTRO_TIMELINE.openStartMs + INTRO_TIMELINE.openEndMs) / 2);
  assert.equal(midOpen.phase, 'opening');
  assert.ok(midOpen.boxesOpenProgress > 0 && midOpen.boxesOpenProgress < 1);

  const done = getIntroStateAtTime(INTRO_TIMELINE.openEndMs + 100);
  assert.equal(done.phase, 'complete');
  assert.equal(done.boxesOpenProgress, 1);
  assert.equal(done.chromeRevealProgress, 1);
  assert.ok(done.introZoomScale < 0.85);
  assert.equal(done.introStageOpacity, 0);
  assert.equal(done.isComplete, true);
});
