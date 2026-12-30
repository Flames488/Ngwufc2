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
