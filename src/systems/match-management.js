export function formatMatchClock(seconds) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export function getHalfLabel(half) { return half === 1 ? '1ST' : '2ND'; }

export function advanceRestartIdle(idle, elapsed) {
  return idle + Math.min(Math.max(0, elapsed), .25);
}

export function createMatchStats() {
  return {
    shots: [0, 0],
    passes: [0, 0],
    tackles: [0, 0],
    saves: [0, 0],
    fouls: [0, 0],
    yellowCards: [0, 0],
    redCards: [0, 0],
    goals: [[], []],
  };
}

export function classifyBallExit({ x, y, z, lastTouch = 0 }) {
  if (Math.abs(x) > 34.5 && Math.abs(z) < 4.2 && y <= 2.35) {
    return { kind: 'GOAL', side: x > 0 ? 0 : 1 };
  }

  const zSide = Math.sign(z || 1);
  if (Math.abs(z) > 22.8 && Math.abs(x) < 34.5) {
    return {
      kind: 'THROW-IN',
      side: 1 - lastTouch,
      location: { x: Math.max(-32, Math.min(32, x)), zSide },
    };
  }

  if (Math.abs(x) > 34.5) {
    const endSign = Math.sign(x);
    const defendingSide = endSign > 0 ? 1 : 0;
    if (lastTouch === defendingSide) {
      return {
        kind: 'CORNER',
        side: 1 - defendingSide,
        location: { endX: endSign * 33, zSide },
      };
    }
    return { kind: 'GOAL KICK', side: defendingSide };
  }

  return null;
}

export function isOffsidePosition(attacker, ball, opponents, attackSign) {
  const attackerX = attacker.x * attackSign;
  const ballX = ball.x * attackSign;
  if (attackerX <= 0 || attackerX <= ballX) return false;

  const opponentLines = opponents
    .map(player => player.x * attackSign)
    .filter(Number.isFinite)
    .sort((a, b) => b - a);
  const secondLastOpponentX = opponentLines[1] ?? 35;
  return attackerX > Math.max(ballX, secondLastOpponentX);
}

export function isOffsideExemptRestart(kind) {
  return kind === 'CORNER' || kind === 'GOAL KICK' || kind === 'THROW-IN';
}

export function judgeFoul({ fouls, yellowCards, serious = false, reckless = false }) {
  const nextFouls = fouls + 1;
  const card = serious ? 'red' : reckless || nextFouls === 2 || nextFouls >= 4 ? 'yellow' : null;
  const nextYellowCards = yellowCards + (card === 'yellow' ? 1 : 0);
  const sentOff = card === 'red' || nextYellowCards >= 2;

  return {
    fouls: nextFouls,
    yellowCards: nextYellowCards,
    card: sentOff && card === 'yellow' ? 'second-yellow' : card,
    sentOff,
  };
}

export function shootoutWinner(attempts, goals, kicksPerSide = 5) {
  if (attempts[0] < kicksPerSide || attempts[1] < kicksPerSide) {
    if (goals[0] > goals[1] + kicksPerSide - attempts[1]) return 0;
    if (goals[1] > goals[0] + kicksPerSide - attempts[0]) return 1;
  }

  if (attempts[0] === attempts[1] && goals[0] !== goals[1]) {
    return goals[0] > goals[1] ? 0 : 1;
  }

  return null;
}

export function nextShootoutSide(attempts, lastSide) {
  if (attempts[0] < attempts[1]) return 0;
  if (attempts[1] < attempts[0]) return 1;
  return 1 - lastSide;
}
