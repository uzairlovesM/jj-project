import { Chess } from 'chess.js';

export type ChessOnlineState = {
  fen: string;
  history: string[];
  lastMove: { from: string; to: string } | null;
  turn: 'w' | 'b';
  winner: 'w' | 'b' | 'draw' | null;
  statusText: string;
};

export function createInitialChessState(): ChessOnlineState {
  const chess = new Chess();
  return {
    fen: chess.fen(),
    history: [],
    lastMove: null,
    turn: 'w',
    winner: null,
    statusText: 'White to move',
  };
}

export function applyChessOnlineMove(
  state: ChessOnlineState,
  playerColor: 'w' | 'b',
  moveInput: { from: string; to: string; promotion?: string },
): { ok: true; state: ChessOnlineState; isCapture: boolean; inCheck: boolean } | { ok: false; error: string } {
  if (state.winner) {
    return { ok: false, error: 'This chess match is already over.' };
  }

  let chess: Chess;
  try {
    chess = new Chess(state.fen);
  } catch {
    return { ok: false, error: 'Board state could not be loaded.' };
  }

  if (chess.turn() !== playerColor) {
    return { ok: false, error: 'Wait for your opponent’s move.' };
  }

  const from = String(moveInput.from ?? '').trim().toLowerCase();
  const to = String(moveInput.to ?? '').trim().toLowerCase();
  const promotionRaw = String(moveInput.promotion ?? 'q').trim().toLowerCase();
  const promotion = ['q', 'r', 'b', 'n'].includes(promotionRaw) ? promotionRaw : 'q';

  if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to)) {
    return { ok: false, error: 'Invalid chess square.' };
  }

  try {
    const applied = chess.move({ from, to, promotion });
    if (!applied) {
      return { ok: false, error: 'Illegal move.' };
    }

    let winner: 'w' | 'b' | 'draw' | null = null;
    let statusText = chess.turn() === 'w' ? 'White to move' : 'Black to move';

    if (chess.isCheckmate()) {
      winner = playerColor;
      statusText = `👑 Checkmate! ${playerColor === 'w' ? 'White' : 'Black'} wins!`;
    } else if (chess.isDraw() || chess.isStalemate()) {
      winner = 'draw';
      statusText = '🤝 Draw!';
    } else if (chess.inCheck()) {
      statusText = `⚠️ Check! ${chess.turn() === 'w' ? 'White' : 'Black'} to move`;
    }

    return {
      ok: true,
      isCapture: Boolean(applied.captured),
      inCheck: chess.inCheck(),
      state: {
        fen: chess.fen(),
        history: [...(state.history ?? []), applied.san].slice(-200),
        lastMove: { from, to },
        turn: chess.turn(),
        winner,
        statusText,
      },
    };
  } catch {
    return { ok: false, error: 'Illegal chess move.' };
  }
}
