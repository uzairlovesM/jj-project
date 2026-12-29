export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';

export const LUDO_COLORS: LudoColor[] = ['red', 'green', 'yellow', 'blue'];

export const LUDO_START_INDEX: Record<LudoColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

export const LUDO_SAFE_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export const LUDO_COLOR_LABEL: Record<LudoColor, string> = {
  red: 'Ruby',
  green: 'Emerald',
  yellow: 'Gold',
  blue: 'Sapphire',
};

export type LudoTokensState = Record<LudoColor, number[]>;

export type LudoOnlineState = {
  tokens: LudoTokensState;
  activeColors: LudoColor[];
  turnColor: LudoColor;
  dice: number;
  rolled: boolean;
  winner: LudoColor | null;
  lastEvent: string;
  consecutiveSixes: number;
};

export function createInitialLudoTokens(): LudoTokensState {
  return {
    red: [-1, -1, -1, -1],
    green: [-1, -1, -1, -1],
    yellow: [-1, -1, -1, -1],
    blue: [-1, -1, -1, -1],
  };
}

export function createInitialLudoState(activeColors: LudoColor[] = ['red', 'yellow']): LudoOnlineState {
  return {
    tokens: createInitialLudoTokens(),
    activeColors,
    turnColor: activeColors[0],
    dice: 1,
    rolled: false,
    winner: null,
    lastEvent: `${LUDO_COLOR_LABEL[activeColors[0]]} rolls first!`,
    consecutiveSixes: 0,
  };
}

export function getLudoOuterIndex(color: LudoColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (LUDO_START_INDEX[color] + progress) % 52;
}

export function getMovableLudoTokens(color: LudoColor, roll: number, tokens: LudoTokensState): number[] {
  const out: number[] = [];
  const list = tokens[color] ?? [];
  list.forEach((prog, idx) => {
    if (prog === -1 && roll === 6) out.push(idx);
    else if (prog >= 0 && prog < 56 && prog + roll <= 56) out.push(idx);
  });
  return out;
}

function nextLudoColor(activeColors: LudoColor[], current: LudoColor): LudoColor {
  const idx = activeColors.indexOf(current);
  if (idx === -1) return activeColors[0];
  return activeColors[(idx + 1) % activeColors.length];
}

export function applyLudoRoll(
  state: LudoOnlineState,
  playerColor: LudoColor,
  forcedRoll?: number,
): { ok: true; state: LudoOnlineState; keptTurn: boolean } | { ok: false; error: string } {
  if (state.winner) return { ok: false, error: 'This match is already finished.' };
  if (state.turnColor !== playerColor) return { ok: false, error: 'Wait for your turn to roll.' };
  if (state.rolled) return { ok: false, error: 'You already rolled. Move a token first.' };

  const roll = forcedRoll && forcedRoll >= 1 && forcedRoll <= 6
    ? forcedRoll
    : 1 + (globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 6);
  const label = LUDO_COLOR_LABEL[playerColor];
  const nextSixes = roll === 6 ? (state.consecutiveSixes ?? 0) + 1 : 0;

  if (nextSixes >= 3) {
    const nextColor = nextLudoColor(state.activeColors, playerColor);
    return {
      ok: true,
      keptTurn: false,
      state: {
        ...state,
        dice: roll,
        rolled: false,
        consecutiveSixes: 0,
        turnColor: nextColor,
        lastEvent: `${label} rolled three 6s — turn passed to ${LUDO_COLOR_LABEL[nextColor]}.`,
      },
    };
  }

  const movable = getMovableLudoTokens(playerColor, roll, state.tokens);
  if (movable.length === 0) {
    const nextColor = nextLudoColor(state.activeColors, playerColor);
    return {
      ok: true,
      keptTurn: false,
      state: {
        ...state,
        dice: roll,
        rolled: false,
        consecutiveSixes: 0,
        turnColor: nextColor,
        lastEvent: `${label} rolled ${roll} — no valid moves. ${LUDO_COLOR_LABEL[nextColor]}’s turn.`,
      },
    };
  }

  return {
    ok: true,
    keptTurn: true,
    state: {
      ...state,
      dice: roll,
      rolled: true,
      consecutiveSixes: nextSixes,
      lastEvent: `${label} rolled ${roll} — pick a glowing token.`,
    },
  };
}

export function applyLudoMove(
  state: LudoOnlineState,
  playerColor: LudoColor,
  tokenIdx: number,
): { ok: true; state: LudoOnlineState; keptTurn: boolean; eventType: 'move' | 'cut' | 'home' | 'win' } | { ok: false; error: string } {
  if (state.winner) return { ok: false, error: 'This match is already finished.' };
  if (state.turnColor !== playerColor) return { ok: false, error: 'Wait for your turn.' };
  if (!state.rolled) return { ok: false, error: 'Roll the dice before moving a token.' };
  if (!Number.isInteger(tokenIdx) || tokenIdx < 0 || tokenIdx > 3) {
    return { ok: false, error: 'Choose a valid token (1–4).' };
  }

  const movable = getMovableLudoTokens(playerColor, state.dice, state.tokens);
  if (!movable.includes(tokenIdx)) {
    return { ok: false, error: 'That token cannot move with the current dice roll.' };
  }

  const nextTokens: LudoTokensState = {
    red: [...state.tokens.red],
    green: [...state.tokens.green],
    yellow: [...state.tokens.yellow],
    blue: [...state.tokens.blue],
  };

  const curProg = nextTokens[playerColor][tokenIdx];
  const targetProg = curProg === -1 ? 0 : curProg + state.dice;
  nextTokens[playerColor][tokenIdx] = targetProg;

  let captured = false;
  const reachedHome = targetProg === 56;
  const outer = getLudoOuterIndex(playerColor, targetProg);
  if (outer !== null && !LUDO_SAFE_INDICES.has(outer)) {
    for (const other of state.activeColors) {
      if (other === playerColor) continue;
      nextTokens[other].forEach((opProg, opIdx) => {
        if (getLudoOuterIndex(other, opProg) === outer) {
          nextTokens[other][opIdx] = -1;
          captured = true;
        }
      });
    }
  }

  const label = LUDO_COLOR_LABEL[playerColor];
  if (nextTokens[playerColor].every((p) => p === 56)) {
    return {
      ok: true,
      keptTurn: false,
      eventType: 'win',
      state: {
        ...state,
        tokens: nextTokens,
        rolled: false,
        winner: playerColor,
        lastEvent: `👑 ${label} wins Ludo Royal!`,
      },
    };
  }

  const bonusRoll = captured || reachedHome || state.dice === 6;
  const nextColor = bonusRoll ? playerColor : nextLudoColor(state.activeColors, playerColor);
  const lastEvent = captured
    ? `💥 ${label} captured a token! Bonus roll.`
    : reachedHome
      ? `🏠 ${label} brought a token home! Bonus roll.`
      : state.dice === 6
        ? `🎲 ${label} rolled 6 — bonus roll!`
        : `${label} moved token ${tokenIdx + 1}. ${LUDO_COLOR_LABEL[nextColor]}’s turn.`;

  return {
    ok: true,
    keptTurn: bonusRoll,
    eventType: captured ? 'cut' : reachedHome ? 'home' : 'move',
    state: {
      ...state,
      tokens: nextTokens,
      rolled: false,
      turnColor: nextColor,
      consecutiveSixes: bonusRoll ? state.consecutiveSixes : 0,
      lastEvent,
    },
  };
}
