import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeConcertRank,
  computeThirdPersonCameraPose,
  createInitialGameState,
  createRhythmNotes,
  evaluateRhythmNoteHit,
  formatVenueClock,
  getActiveObjectives,
  getFloorElevation,
  getInteractableDefinitions,
  getNearestInteractable,
  hitsCollider,
  isFaderMixValid,
  isTunerNeedleInZone,
  tryMovePlayer,
} from './rules';

test('player spawns on open RN 569 parking facing SAS entrance without collider overlap', () => {
  const state = createInitialGameState();
  const floor = getFloorElevation(state.player.x, state.player.z, state.player.y);
  assert.ok(floor !== null);
  assert.equal(floor.zone.id, 'parking');
  assert.equal(hitsCollider(state.player.x, state.player.z, state.player.y), false);
  assert.equal(state.cameraMode, 'third');

  // Moving forward (-X when yaw = PI/2) moves freely toward SAS 1 & 2
  const step = tryMovePlayer(state.player, 1, 0, false, 0.2);
  assert.equal(step.moved, true);
  assert.ok(step.x < state.player.x);
});

test('ramps interpolate elevation smoothly for Gradin Bleu and Niveau 01 (+3.64m)', () => {
  // Middle of gradin stairs (z = 10.0..18.5 -> y = 0.0..2.6)
  const midGradin = getFloorElevation(0, 14.25, 1.0);
  assert.ok(midGradin !== null);
  assert.equal(midGradin.zone.id, 'gradin_stairs');
  assert.ok(Math.abs(midGradin.y - 1.3) < 0.02);

  // Top of Niveau 01 studio stairs (z = -11.5..-3.5 -> y = 3.64..0.0)
  const topNiv01 = getFloorElevation(18.0, -11.5, 3.5);
  assert.ok(topNiv01 !== null);
  assert.ok(Math.abs(topNiv01.y - 3.64) < 0.02);
});

test('colliders block stage lip and bar counter at ground level, but allow passing above', () => {
  // Stage front lip collider [-5.6, -0.2, 5.6, 0.2, -0.5, 2.0]
  assert.equal(hitsCollider(0, 0, 0), true);
  // Tourbus collider [26.5, 1.0, 31.0, 4.2, -0.5, 3.5]
  assert.equal(hitsCollider(28.0, 2.5, 0), true);
  // Open floor in Café-Musique
  assert.equal(hitsCollider(12.0, 8.0, 0), false);
});

test('getNearestInteractable respects vertical level separation (Niv. 00 vs Niv. 01)', () => {
  const state = createInitialGameState();
  const defs = getInteractableDefinitions(state);

  // Near Studio 4 XLR cable coordinates at y=0 (ground) should NOT match y=3.64 cable
  const wrongFloor = getNearestInteractable({ x: 11.0, y: 0.0, z: -16.2 }, defs);
  assert.equal(wrongFloor, null);

  // On Niveau 01 (y=3.64) it MUST match
  const rightFloor = getNearestInteractable({ x: 11.0, y: 3.64, z: -16.2 }, defs);
  assert.ok(rightFloor !== null);
  assert.equal(rightFloor.id, 'xlrCable');
});

test('mini-game validators for FOH faders and guitar tuner', () => {
  assert.equal(isFaderMixValid([70, 75, 80, 85]), true);
  assert.equal(isFaderMixValid([69, 75, 80, 85]), false);
  assert.equal(isFaderMixValid([75, 86, 80, 80]), false);

  assert.equal(isTunerNeedleInZone(49), true);
  assert.equal(isTunerNeedleInZone(39), false);
  assert.equal(isTunerNeedleInZone(59), false);
});

test('rhythm scoring applies Star Power 2x multiplier and computes rank', () => {
  const notes = createRhythmNotes();
  assert.equal(notes.length, 56);

  // First note is at t = 2.0 on lane 0
  const normalHit = evaluateRhythmNoteHit(notes, 0, 2.01, 0, false);
  assert.equal(normalHit.hit, true);
  assert.equal(normalHit.quality, 'perfect');
  assert.equal(normalHit.points, 105); // (100 + 1*5) * 1

  const starHit = evaluateRhythmNoteHit(notes, 0, 2.01, 0, true);
  assert.equal(starHit.hit, true);
  assert.equal(starHit.points, 210); // (100 + 1*5) * 2

  const summary = computeConcertRank(52, 56, 8400, 28, 100);
  assert.equal(summary.accuracy, 93);
  assert.equal(summary.rank, "S — LÉGENDE DE L'USINE");
  assert.equal(formatVenueClock(35), '20:30');
});

test('computeThirdPersonCameraPose positions over-the-shoulder behind player facing forward', () => {
  const state = createInitialGameState();
  // Player at (25.5, 0, 7.5), yaw = PI/2 -> facing -X
  const pose = computeThirdPersonCameraPose(state.player);
  // Camera should be behind player (+X) and slightly higher
  assert.ok(pose.desiredPos.x > state.player.x + 2.0);
  assert.ok(pose.desiredPos.y > 1.5);
  // LookAt should be ahead of player (-X)
  assert.ok(pose.lookAt.x < state.player.x - 4.0);
});

test('getActiveObjectives updates quest markers as flags and inventory progress', () => {
  const state = createInitialGameState();
  const initialMarkers = getActiveObjectives(state);
  assert.ok(initialMarkers.some((m) => m.id === 'samira' && m.primary));
  assert.ok(initialMarkers.some((m) => m.id === 'gerard' && !m.primary));

  state.flags.talkedSamira = true;
  state.inventory.push({ id: 'coffee', label: 'Café serré', icon: '☕' });
  const afterSamira = getActiveObjectives(state);
  assert.equal(afterSamira.some((m) => m.id === 'samira'), false);
  assert.ok(afterSamira.some((m) => m.id === 'gerard' && m.primary));
});
