export function nextPlayer(squad, current) {
  if (!squad.length) return current;
  const index = squad.indexOf(current);
  return squad[(index + 1 + squad.length) % squad.length];
}

export function selectedPlayerLabel(player, team) {
  if (player.keeper) return 'GOALKEEPER';
  return player.index === 0 ? team.star : `${team.short} ${player.index + 10}`;
}

export function playerFacingDirection(rotationY) {
  return { x: -Math.sin(rotationY), z: -Math.cos(rotationY) };
}

export function playerFacingRotation(direction) {
  return Math.atan2(-direction.x, -direction.z);
}

export function joystickMovementInput(x, y) {
  return { x, z: y };
}

export function canCarryBall(distance, height, releaseTime = 0) {
  return releaseTime <= 0 && distance < 1.35 && height < 1.25;
}

export function advanceShotCharge(charge, dt) {
  return Math.min(1, charge + Math.max(0, dt) * .65);
}
