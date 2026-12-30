export function followMatchCamera(camera, THREE, ball, selectedPlayer, dt, celebrationTarget = null, mode = 'broadcast') {
  const focus = celebrationTarget
    ? celebrationTarget.g.position.clone()
    : ball.position.clone().lerp(selectedPlayer.g.position, .16);
  const attackZoom = Math.max(0, Math.min(1, (Math.abs(ball.position.x) - 8) / 25));
  let desired;
  if (celebrationTarget) {
    const side = celebrationTarget.side === 0 ? -1 : 1;
    desired = new THREE.Vector3(focus.x + side * 8, 13, focus.z + 14);
  } else if (mode === 'action') {
    const attackSign = selectedPlayer.side === 0 ? 1 : -1;
    desired = new THREE.Vector3(
      selectedPlayer.g.position.x - attackSign * 9,
      10,
      selectedPlayer.g.position.z + 13
    );
  } else if (mode === 'tactical') {
    desired = new THREE.Vector3(focus.x, 36, focus.z + 4);
  } else {
    const offsetX = ball.position.x > 0 ? -12 : 12;
    desired = new THREE.Vector3(focus.x + offsetX, 18 - attackZoom * 2, focus.z + 20);
  }
  camera.position.lerp(desired, 1 - Math.pow(.00035, dt));
  camera.lookAt(focus.x, celebrationTarget ? 1.2 : 0, focus.z);
}
