export function dampVelocity(velocity, dt, drag = .985) {
  velocity.multiplyScalar(Math.pow(drag, dt * 60));
  return velocity;
}

export function applyGravity(position, velocity, dt, ground = .43) {
  velocity.y -= 9.8 * dt;
  if (position.y < ground) {
    position.y = ground;
    if (velocity.y < -1.1) {
      velocity.y *= -.42;
      if (velocity.y < 1.25) velocity.y = 0;
    } else if (velocity.y < 0) {
      velocity.y = 0;
    }
  }
}

export function restartKickVelocity(kind, direction) {
  const [power, lift] = kind === 'CORNER' ? [13.5, 6.5]
    : kind === 'THROW-IN' ? [11.5, 5.3]
      : kind === 'GOAL KICK' ? [15, 6]
        : kind === 'HEADER' ? [16, 4.6]
          : [13, .8];
  const length = Math.hypot(direction.x, direction.z) || 1;
  return {
    x: direction.x / length * power,
    y: lift,
    z: direction.z / length * power,
  };
}

export function predictBallAtX(position, velocity, targetX, gravity = 9.8) {
  if (![position.x, position.y, position.z, velocity.x, velocity.y, velocity.z, targetX, gravity].every(Number.isFinite)
    || Math.abs(velocity.x) < .001) return null;
  const time = (targetX - position.x) / velocity.x;
  if (time <= 0) return null;
  return {
    time,
    z: position.z + velocity.z * time,
    y: position.y + velocity.y * time - .5 * gravity * time * time,
  };
}

export function sweepBallAtX(previousPosition, currentPosition, targetX) {
  const values = [
    previousPosition.x, previousPosition.y, previousPosition.z,
    currentPosition.x, currentPosition.y, currentPosition.z, targetX,
  ];
  if (!values.every(Number.isFinite)) return null;
  const deltaX = currentPosition.x - previousPosition.x;
  if (Math.abs(deltaX) < .001) return null;
  const fraction = (targetX - previousPosition.x) / deltaX;
  if (fraction < 0 || fraction > 1) return null;
  return {
    fraction,
    y: previousPosition.y + (currentPosition.y - previousPosition.y) * fraction,
    z: previousPosition.z + (currentPosition.z - previousPosition.z) * fraction,
  };
}
