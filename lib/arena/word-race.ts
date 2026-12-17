export type LetterStatus = 'correct' | 'present' | 'absent';

export const MAX_WORD_ATTEMPTS = 6;
export const WORD_LENGTH = 5;

/** Curated, clean, universally recognized 5-letter English word bank. */
const DAILY_WORDS = [
  'ARENA', 'SPARK', 'CROWN', 'LIGHT', 'QUIZZ', 'PRISM', 'CLOUD', 'QUEST',
  'BRAVE', 'CRAFT', 'PULSE', 'NEXUS', 'ORBIT', 'FLAME', 'SOLAR', 'SWIFT',
  'SCORE', 'STORM', 'BLINK', 'CHESS', 'CLIMB', 'DREAM', 'FOCUS', 'FORCE',
  'GLORY', 'GRAPH', 'HEART', 'INDEX', 'JUICE', 'LOGIC', 'MAGIC', 'MATCH',
  'METAL', 'MINDS', 'MUSIC', 'NIGHT', 'OCEAN', 'PEARL', 'PILOT', 'PIXEL',
  'PLANT', 'POWER', 'PRIDE', 'PRIME', 'PROOF', 'RADAR', 'RALLY', 'RANGE',
  'REACH', 'RIVAL', 'RIVER', 'ROYAL', 'SCALE', 'SHARP', 'SHINE', 'SKILL',
  'SMART', 'SMILE', 'SOLID', 'SOUND', 'SPACE', 'SPEED', 'STAGE', 'START',
  'STEAM', 'STEEL', 'STONE', 'STORY', 'STUDY', 'STYLE', 'SURGE', 'THINK',
  'TIGER', 'TITLE', 'TOWER', 'TRACK', 'TRAIL', 'TRAIN', 'TREND', 'TRUST',
  'TRUTH', 'ULTRA', 'UNITY', 'VALUE', 'VAULT', 'VENUE', 'VIDEO', 'VOICE',
  'WATCH', 'WATER', 'WAVES', 'WORLD', 'WORTH', 'WRITE', 'YOUTH', 'ZONES',
  'ALERT', 'ANGLE', 'AUDIO', 'BADGE', 'BASIC', 'BEACH', 'BEGIN', 'BOOST',
  'BUILD', 'CHAIN', 'CHARM', 'CHASE', 'CLEAR', 'COLOR', 'COMET', 'DANCE',
  'DEPTH', 'DRIVE', 'EARTH', 'ELITE', 'ENTRY', 'EVENT', 'FLASH', 'FRAME',
  'FRESH', 'FROST', 'GIANT', 'GLOBE', 'GRACE', 'GRAND', 'GUIDE', 'HAPPY',
].filter((w) => w.length === 5 && w !== 'QUIZZ');

export function getUtcDayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** Deterministic daily word chosen only on the server (never exposed to browser). */
export function getDailyWordForDate(dayKey = getUtcDayKey()): string {
  let hash = 2166136261;
  for (let i = 0; i < dayKey.length; i += 1) {
    hash ^= dayKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = Math.abs(hash) % DAILY_WORDS.length;
  return DAILY_WORDS[index];
}

/** Accurate duplicate-letter-safe Wordle evaluation. */
export function evaluateWordGuess(guessRaw: string, targetRaw: string): LetterStatus[] {
  const guess = guessRaw.toUpperCase();
  const target = targetRaw.toUpperCase();
  const result: LetterStatus[] = Array(WORD_LENGTH).fill('absent');
  const remaining = new Map<string, number>();

  for (let i = 0; i < WORD_LENGTH; i += 1) {
    if (guess[i] === target[i]) {
      result[i] = 'correct';
    } else {
      remaining.set(target[i], (remaining.get(target[i]) ?? 0) + 1);
    }
  }

  for (let i = 0; i < WORD_LENGTH; i += 1) {
    if (result[i] === 'correct') continue;
    const ch = guess[i];
    const count = remaining.get(ch) ?? 0;
    if (count > 0) {
      result[i] = 'present';
      remaining.set(ch, count - 1);
    }
  }

  return result;
}

export function buildWordShareGrid(evaluations: LetterStatus[][]): string {
  return evaluations
    .map((row) =>
      row
        .map((cell) => (cell === 'correct' ? '🟨' : cell === 'present' ? '🟪' : '⬛'))
        .join(''),
    )
    .join('\n');
}
