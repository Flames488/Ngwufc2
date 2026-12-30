import test from 'node:test';
import assert from 'node:assert/strict';
import { formationTarget, nearestPlayer, playerSeparationOffset, supportRunTarget } from '../src/systems/ai.js';
import { predictBallAtX, restartKickVelocity, sweepBallAtX } from '../src/systems/ball-physics.js';
import { classifyBallExit, createMatchStats, judgeFoul, nextShootoutSide, shootoutWinner } from '../src/systems/match-management.js';
import { animateGoalCelebration } from '../src/systems/celebrations.js';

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
  const scorer = { g: { position: { x: 1, y: 0, z: 2 }, rotation: { y: Math.PI / 2 } }, arms: [] };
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
