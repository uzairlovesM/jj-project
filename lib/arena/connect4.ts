export const C4_ROWS = 6;
export const C4_COLS = 7;

export type C4Cell = 0 | 1 | 2;
export type C4Board = C4Cell[][];
export type C4Coord = [number, number];

export type C4State = {
  board: C4Board;
  moves: number;
  lastMove: { row: number; col: number; player: 1 | 2 } | null;
  winningLine: C4Coord[] | null;
  winner: 1 | 2 | 'draw' | null;
};

export function createInitialC4State(): C4State {
  const board: C4Board = Array.from({ length: C4_ROWS }, () =>
    Array.from({ length: C4_COLS }, () => 0 as C4Cell),
  );
  return {
    board,
    moves: 0,
    lastMove: null,
    winningLine: null,
    winner: null,
  };
}

export function findDropRow(board: C4Board, col: number): number {
  if (!Number.isInteger(col) || col < 0 || col >= C4_COLS) return -1;
  for (let r = C4_ROWS - 1; r >= 0; r -= 1) {
    if (board[r]?.[col] === 0) return r;
  }
  return -1;
}

export function findWinningLine(board: C4Board, row: number, col: number, player: 1 | 2): C4Coord[] | null {
  const directions: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (const [dr, dc] of directions) {
    const line: C4Coord[] = [[row, col]];

    for (let step = 1; step < 4; step += 1) {
      const r = row + dr * step;
      const c = col + dc * step;
      if (r < 0 || r >= C4_ROWS || c < 0 || c >= C4_COLS || board[r][c] !== player) break;
      line.push([r, c]);
    }
    for (let step = 1; step < 4; step += 1) {
      const r = row - dr * step;
      const c = col - dc * step;
      if (r < 0 || r >= C4_ROWS || c < 0 || c >= C4_COLS || board[r][c] !== player) break;
      line.unshift([r, c]);
    }

    if (line.length >= 4) return line.slice(0, 4);
  }
  return null;
}

export function applyC4Move(
  state: C4State,
  col: number,
  player: 1 | 2,
): { ok: true; state: C4State; row: number } | { ok: false; error: string } {
  if (state.winner !== null) return { ok: false, error: 'This match has already ended.' };
  const row = findDropRow(state.board, col);
  if (row === -1) return { ok: false, error: 'That column is full. Choose another column.' };

  const nextBoard = state.board.map((r) => [...r]) as C4Board;
  nextBoard[row][col] = player;
  const moves = state.moves + 1;
  const winningLine = findWinningLine(nextBoard, row, col, player);
  const winner: 1 | 2 | 'draw' | null = winningLine
    ? player
    : moves >= C4_ROWS * C4_COLS
      ? 'draw'
      : null;

  return {
    ok: true,
    row,
    state: {
      board: nextBoard,
      moves,
      lastMove: { row, col, player },
      winningLine,
      winner,
    },
  };
}

export function pickSmartAiColumn(state: C4State, aiPlayer: 1 | 2 = 2): number {
  const humanPlayer: 1 | 2 = aiPlayer === 1 ? 2 : 1;
  const validCols: number[] = [];
  for (let c = 0; c < C4_COLS; c += 1) {
    if (findDropRow(state.board, c) !== -1) validCols.push(c);
  }
  if (validCols.length === 0) return -1;

  for (const col of validCols) {
    const sim = applyC4Move(state, col, aiPlayer);
    if (sim.ok && sim.state.winner === aiPlayer) return col;
  }

  for (const col of validCols) {
    const sim = applyC4Move(state, col, humanPlayer);
    if (sim.ok && sim.state.winner === humanPlayer) return col;
  }

  let bestScore = -Infinity;
  let bestCol = validCols[0];
  for (const col of validCols) {
    let score = 3 - Math.abs(3 - col);
    const sim = applyC4Move(state, col, aiPlayer);
    if (sim.ok && !sim.state.winner) {
      for (const replyCol of validCols) {
        const reply = applyC4Move(sim.state, replyCol, humanPlayer);
        if (reply.ok && reply.state.winner === humanPlayer) {
          score -= 10;
          break;
        }
      }
      const r = sim.row;
      const b = sim.state.board;
      if (col > 0 && b[r][col - 1] === aiPlayer) score += 1.5;
      if (col < C4_COLS - 1 && b[r][col + 1] === aiPlayer) score += 1.5;
      if (r < C4_ROWS - 1 && b[r + 1][col] === aiPlayer) score += 1.2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCol = col;
    }
  }
  return bestCol;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}
