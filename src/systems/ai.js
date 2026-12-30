export function nearestPlayer(list, position, filter = () => true) {
  let best = null;
  let distance = Infinity;
  for (const player of list) {
    if (!filter(player)) continue;
    const next = player.g.position.distanceToSquared(position);
    if (next < distance) { distance = next; best = player; }
  }
  return best;
}

export function playerSeparationOffset(first, second, minDistance = .92, maxCorrection = .12, seed = 0) {
  let dx = first.x - second.x;
  let dz = first.z - second.z;
  const distance = Math.hypot(dx, dz);
  if (distance >= minDistance) return null;
  if (distance < .001) {
    const angle = seed * 2.399963229728653;
    dx = Math.cos(angle);
    dz = Math.sin(angle);
  } else {
    dx /= distance;
    dz /= distance;
  }
  const correction = Math.min((minDistance - distance) * .5, maxCorrection);
  return { x: dx * correction, z: dz * correction };
}

export const tactics = [
  { id: 'balanced', label: 'BALANCED' },
  { id: 'attack', label: 'ATTACK' },
  { id: 'dropback', label: 'DROP BACK' },
];

export function formationTarget(player, attackSign, ballPosition, hasPossession, defending, tactic = 'balanced') {
  const target = player.home.clone();
  const attacking = tactic === 'attack';
  const cautious = tactic === 'dropback';

  if (defending) {
    target.x += attackSign * (attacking ? 3 : cautious ? -4.5 : 0);
    const ballShift = Math.max(-8, Math.min(8, ballPosition.z - target.z));
    target.z += ballShift * (attacking ? .34 : cautious ? .14 : .22);
    return target;
  }

  const advance = hasPossession
    ? attacking ? 11 : cautious ? 1.5 : 6.5
    : attacking ? 5 : cautious ? -1 : 2.5;
  target.x += attackSign * advance;
  const lane = player.index % 2 === 0 ? -1 : 1;
  target.z += lane * (attacking ? 3 : cautious ? .7 : 1.7);
  if (hasPossession) {
    target.z += Math.max(-5, Math.min(5, ballPosition.z - target.z)) * .08;
  }
  return target;
}

export function supportRunTarget(player, carrier, attackSign) {
  const lane = player.index % 2 === 0 ? -1 : 1;
  const target = player.home.clone();
  target.set(
    Math.max(-29, Math.min(29, carrier.g.position.x + attackSign * 6)),
    0,
    Math.max(-18, Math.min(18, carrier.g.position.z + lane * 5)),
  );
  return target;
}
