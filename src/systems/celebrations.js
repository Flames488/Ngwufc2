export function animateGoalCelebration(team, scorer, dt, elapsed, origin = scorer?.g.position) {
  if (!scorer || !origin) return;
  const forwardX = -Math.sin(scorer.g.rotation.y);
  const forwardZ = -Math.cos(scorer.g.rotation.y);
  const run = Math.min(5.5, elapsed * 3.2);
  scorer.g.position.x = Math.max(-35.1, Math.min(35.1, origin.x + forwardX * run));
  scorer.g.position.z = Math.max(-21.5, Math.min(21.5, origin.z + forwardZ * run));
  scorer.arms?.forEach((arm, i) => {
    arm.rotation.z = (i ? 1 : -1) * (1.05 + Math.sin(elapsed * 9) * .12);
  });
  scorer.g.position.y = Math.abs(Math.sin(elapsed * 7)) * .18;

  team.forEach((player, index) => {
    if (player === scorer) return;
    const angle = index * Math.PI * 2 / Math.max(1, team.length);
    const targetX = origin.x + Math.cos(angle) * 2.2;
    const targetZ = origin.z + Math.sin(angle) * 2.2;
    player.g.position.x += (targetX - player.g.position.x) * Math.min(1, dt * 2.8);
    player.g.position.z += (targetZ - player.g.position.z) * Math.min(1, dt * 2.8);
    player.arms?.forEach((arm, i) => {
      arm.rotation.z = (i ? 1 : -1) * (.85 + Math.sin(elapsed * 8 + index) * .18);
    });
  });
}
