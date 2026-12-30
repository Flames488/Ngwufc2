export function nextPlayer(squad, current) {
  if (!squad.length) return current;
  const index = squad.indexOf(current);
  return squad[(index + 1 + squad.length) % squad.length];
}

export function selectedPlayerLabel(player, team) {
  if (player.keeper) return 'GOALKEEPER';
  return player.index === 0 ? team.star : `${team.short} ${player.index + 10}`;
}
