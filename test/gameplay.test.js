import test from 'node:test';
import assert from 'node:assert/strict';
import { formationTarget, nearestPlayer, supportRunTarget } from '../src/systems/ai.js';
import { createMatchStats, judgeFoul, nextShootoutSide, shootoutWinner } from '../src/systems/match-management.js';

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
