export function animateGoalCelebration(team, scorer, dt, elapsed) {
  if (!scorer) return;
  const centre = scorer.g.position;
  team.forEach((player, index) => {
    if (player === scorer) {
      const forward = new (centre.constructor)(Math.sin(player.g.rotation.y), 0, Math.cos(player.g.rotation.y));
      player.g.position.addScaledVector(forward, Math.min(5.5, dt * 5.5));
      player.arms?.forEach((arm, i) => { arm.rotation.z = (i ? 1 : -1) * (1.05 + Math.sin(elapsed * 9) * .12); });
      player.g.position.y = Math.abs(Math.sin(elapsed * 7)) * .18;
    } else {
      const angle = index * Math.PI * 2 / Math.max(1, team.length);
      const targetX = centre.x + Math.cos(angle) * 2.2;
      const targetZ = centre.z + Math.sin(angle) * 2.2;
      player.g.position.x += (targetX - player.g.position.x) * Math.min(1, dt * 2.8);
      player.g.position.z += (targetZ - player.g.position.z) * Math.min(1, dt * 2.8);
      player.arms?.forEach((arm, i) => { arm.rotation.z = (i ? 1 : -1) * (.85 + Math.sin(elapsed * 8 + index) * .18); });
    }
  });
}
