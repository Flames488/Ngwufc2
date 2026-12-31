import test from 'node:test';
import assert from 'node:assert/strict';
import { formationTarget, nearestPlayer, playerSeparationOffset, supportRunTarget } from '../src/systems/ai.js';
import { predictBallAtX, restartKickVelocity, sweepBallAtX } from '../src/systems/ball-physics.js';
import { advanceRestartIdle, classifyBallExit, createMatchStats, isOffsideExemptRestart, isOffsidePosition, judgeFoul, nextShootoutSide, shootoutWinner } from '../src/systems/match-management.js';
import { animateGoalCelebration } from '../src/systems/celebrations.js';
import { advanceShotCharge, canCarryBall, joystickMovementInput, playerFacingDirection, playerFacingRotation } from '../src/systems/player-controls.js';

test('a kicked ball is not immediately recaptured by its former carrier', () => {
  assert.equal(canCarryBall(.8, .43, .2), false);
  assert.equal(canCarryBall(.8, .43, 0), true);
  assert.equal(canCarryBall(1.35, .43, 0), false);
  assert.equal(canCarryBall(.8, 1.25, 0), false);
});

test('shot charge advances while held and clamps at full power', () => {
  assert.equal(advanceShotCharge(0, .5), .325);
  assert.equal(advanceShotCharge(.9, .5), 1);
  assert.equal(advanceShotCharge(.4, 0), .4);
});

test('restart auto-take timers ignore long frame stalls', () => {
  assert.equal(advanceRestartIdle(0, .016), .016);
  assert.equal(advanceRestartIdle(2, 10), 2.25);
  assert.equal(advanceRestartIdle(2, -1), 2);
});

test('player visual facing follows movement direction and uses the model front axis', () => {
  const forward = playerFacingDirection(0);
  const right = playerFacingDirection(-Math.PI / 2);
  assert.ok(Math.abs(forward.x) < 1e-10);
  assert.equal(forward.z, -1);
  assert.equal(right.x, 1);
  assert.ok(Math.abs(right.z) < 1e-10);

  for (const direction of [{ x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }, { x: 0, z: 1 }]) {
    const facing = playerFacingDirection(playerFacingRotation(direction));
    assert.ok(Math.abs(facing.x - direction.x) < 1e-10);
    assert.ok(Math.abs(facing.z - direction.z) < 1e-10);
  }
});

test('joystick up and down match the keyboard forward and backward directions', () => {
  assert.deepEqual(joystickMovementInput(0, -1), { x: 0, z: -1 });
  assert.deepEqual(joystickMovementInput(0, 1), { x: 0, z: 1 });
});

test('tactic modes move attacking teammates into distinct shapes', () => {
  const player = { index: 4, home: { clone: () => ({ x: -8, z: -9 }) } };
  const ball = { z: 0 };
  const balanced = formationTarget(player, 1, ball, true, false, 'balanced');
  const attacking = formationTarget(player, 1, ball, true, false, 'attack');
  const dropback = formationTarget(player, 1, ball, true, false, 'dropback');

  assert.ok(attacking.x > balanced.x);
  assert.ok(balanced.x > dropback.x);
});

test('support run creates a forward passing lane away from the carrier', () => {
  const player = { index: 2, home: { clone: () => ({ set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }) } };
  const carrier = { g: { position: { x: 3, z: 1 } } };
  const target = supportRunTarget(player, carrier, 1);

  assert.equal(target.x, 9);
  assert.equal(target.y, 0);
  assert.equal(target.z, -4);
});

test('automatic selection prefers the closest available player', () => {
  const players = [
    { sentOff: false, g: { position: { distanceToSquared: () => 16 } } },
    { sentOff: true, g: { position: { distanceToSquared: () => 1 } } },
    { sentOff: false, g: { position: { distanceToSquared: () => 4 } } },
  ];

  assert.equal(nearestPlayer(players, {}, player => !player.sentOff), players[2]);
});

test('player separation pushes overlaps apart without affecting spaced players', () => {
  const offset = playerSeparationOffset({ x: 0, z: 0 }, { x: .4, z: 0 }, .9, .5);
  assert.deepEqual(offset, { x: -.25, z: 0 });
  assert.equal(playerSeparationOffset({ x: 0, z: 0 }, { x: 1, z: 0 }, .9), null);
  assert.notDeepEqual(playerSeparationOffset({ x: 0, z: 0 }, { x: 0, z: 0 }, .9, .5, 1), { x: 0, z: 0 });
});

test('ball exits award goals, corners, goal kicks, and throw-ins correctly', () => {
  assert.deepEqual(classifyBallExit({ x: 35, y: .43, z: 0, lastTouch: 1 }), { kind: 'GOAL', side: 0 });
  assert.deepEqual(classifyBallExit({ x: 35, y: .43, z: 23, lastTouch: 1 }), {
    kind: 'CORNER', side: 0, location: { endX: 33, zSide: 1 },
  });

  assert.deepEqual(classifyBallExit({ x: 35, y: .43, z: 23, lastTouch: 0 }), { kind: 'GOAL KICK', side: 1 });
  assert.deepEqual(classifyBallExit({ x: 8, y: 3, z: -23, lastTouch: 0 }), {
    kind: 'THROW-IN', side: 1, location: { x: 8, zSide: -1 },
  });
  assert.equal(classifyBallExit({ x: 0, y: .43, z: 0 }), null);
});

test('offside checks compare attackers with the ball and second-last opponent in either direction', () => {
  const opponents = [{ x: 8 }, { x: 14 }, { x: 30 }];
  assert.equal(isOffsidePosition({ x: 11 }, { x: 6 }, opponents, 1), false);
  assert.equal(isOffsidePosition({ x: 15 }, { x: 6 }, opponents, 1), true);
  assert.equal(isOffsidePosition({ x: 18 }, { x: 18 }, opponents, 1), false);
  assert.equal(isOffsidePosition({ x: 12 }, { x: 13 }, opponents, 1), false);
  assert.equal(isOffsidePosition({ x: 34 }, { x: 20 }, [{ x: 30 }], 1), false);
  assert.equal(isOffsidePosition({ x: -15 }, { x: -6 }, opponents.map(({ x }) => ({ x: -x })), -1), true);
  assert.equal(isOffsidePosition({ x: -4 }, { x: -6 }, opponents.map(({ x }) => ({ x: -x })), -1), false);
});

test('only throw-ins, goal kicks, and corners exempt offside from the restart', () => {
  for (const kind of ['THROW-IN', 'GOAL KICK', 'CORNER']) {
    assert.equal(isOffsideExemptRestart(kind), true);
  }
  for (const kind of ['KICK-OFF', 'FREE KICK', 'OFFSIDE', 'PENALTY']) {
    assert.equal(isOffsideExemptRestart(kind), false);
  }
});

test('set-piece kicks have distinct flight and goalkeepers can predict shots', () => {
  const cross = restartKickVelocity('CORNER', { x: -1, z: 0 });
  const throwIn = restartKickVelocity('THROW-IN', { x: 0, z: 1 });
  assert.ok(cross.y > throwIn.y);
  assert.ok(Math.hypot(cross.x, cross.z) > Math.hypot(throwIn.x, throwIn.z));

  const intercept = predictBallAtX({ x: 0, y: 2, z: 1 }, { x: 10, y: 4, z: 2 }, 5);
  assert.deepEqual(intercept, { time: .5, z: 2, y: 2.775 });
  assert.equal(predictBallAtX({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, 5), null);
});

test('goalkeeper collision detects fast shots crossing its line between frames', () => {
  assert.deepEqual(
    sweepBallAtX({ x: 30, y: 1, z: -2 }, { x: 32, y: 3, z: 2 }, 31),
    { fraction: .5, y: 2, z: 0 },
  );
  assert.equal(sweepBallAtX({ x: 30, y: 1, z: 0 }, { x: 30.5, y: 1, z: 1 }, 31), null);
});

test('goal celebrations move from a fixed scorer origin instead of accumulating drift', () => {
  const scorer = { g: { position: { x: 1, y: 0, z: 2 }, rotation: { y: -Math.PI / 2 } }, arms: [] };
  const origin = { x: 1, z: 2 };
  animateGoalCelebration([scorer], scorer, .1, .1, origin);
  const firstX = scorer.g.position.x;
  animateGoalCelebration([scorer], scorer, .1, .2, origin);

  assert.equal(firstX, 1 + .32);
  assert.equal(scorer.g.position.x, 1 + .64);
});

test('fouls escalate from caution to second-yellow dismissal', () => {
  const first = judgeFoul({ fouls: 0, yellowCards: 0, reckless: true });
  const second = judgeFoul({ fouls: first.fouls, yellowCards: first.yellowCards });

  assert.equal(first.card, 'yellow');
  assert.equal(second.card, 'second-yellow');
  assert.equal(second.sentOff, true);
  assert.equal(judgeFoul({ fouls: 0, yellowCards: 0, serious: true }).card, 'red');
});

test('penalty shootout resolves clinchers but waits for equal sudden-death rounds', () => {
  assert.equal(shootoutWinner([5, 4], [4, 1]), 0);
  assert.equal(shootoutWinner([6, 5], [4, 3]), null);
  assert.equal(shootoutWinner([6, 6], [4, 3]), 0);
  assert.equal(nextShootoutSide([6, 5], 0), 1);
});

test('match stats track cards independently for each team', () => {
  assert.deepEqual(createMatchStats().yellowCards, [0, 0]);
  assert.deepEqual(createMatchStats().redCards, [0, 0]);
});
