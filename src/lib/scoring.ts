import {
  MatchQuiz,
  POINTS_EXTRA_CHECKLIST,
  POINTS_SCORE,
  POINTS_SCORER,
  POINTS_WINNER,
  PredictionEntry,
  ScoredPrediction,
} from '../types/quiz';

export function normalizePlayerName(name: string): string {
  return String(name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[øØ]/g, 'o')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isGoalscorerMatch(predicted: string, official: string): boolean {
  const normPred = normalizePlayerName(predicted);
  const normOfficial = normalizePlayerName(official);
  if (!normPred || !normOfficial) return false;
  if (normPred === normOfficial) return true;

  // Allow surname-only match (e.g. "Saka" matches "Bukayo Saka") when unambiguous
  const predTokens = normPred.split(' ');
  const officialTokens = normOfficial.split(' ');
  if (
    predTokens.length === 1 &&
    predTokens[0].length >= 4 &&
    officialTokens.includes(predTokens[0])
  ) {
    return true;
  }
  if (
    officialTokens.length === 1 &&
    officialTokens[0].length >= 4 &&
    predTokens.includes(officialTokens[0])
  ) {
    return true;
  }

  return false;
}

export function evaluatePrediction(
  entry: PredictionEntry,
  match: MatchQuiz | null
): ScoredPrediction {
  const extraPoints = entry.hasExtraChecklist ? POINTS_EXTRA_CHECKLIST : 0;

  if (!match || match.status !== 'finished') {
    return {
      entry,
      winnerCorrect: false,
      scoreCorrect: false,
      scorerCorrect: false,
      correctCount: 0,
      basePoints: 0,
      extraPoints,
      totalPoints: extraPoints,
    };
  }

  const winnerCorrect = entry.predictedWinner === match.officialWinner;
  const scoreCorrect =
    entry.predictedArsenalScore === match.officialArsenalScore &&
    entry.predictedOpponentScore === match.officialOpponentScore;
  const scorerCorrect = isGoalscorerMatch(
    entry.predictedGoalscorer,
    match.officialFirstGoalscorer
  );

  const correctCount =
    (winnerCorrect ? 1 : 0) + (scoreCorrect ? 1 : 0) + (scorerCorrect ? 1 : 0);

  const basePoints =
    (winnerCorrect ? POINTS_WINNER : 0) +
    (scoreCorrect ? POINTS_SCORE : 0) +
    (scorerCorrect ? POINTS_SCORER : 0);

  return {
    entry,
    winnerCorrect,
    scoreCorrect,
    scorerCorrect,
    correctCount,
    basePoints,
    extraPoints,
    totalPoints: basePoints + extraPoints,
  };
}

function getTimestampMillis(ts: unknown): number {
  if (!ts) return Number.MAX_SAFE_INTEGER;
  if (typeof ts === 'object' && ts !== null) {
    if (
      'toMillis' in ts &&
      typeof (ts as { toMillis?: unknown }).toMillis === 'function'
    ) {
      return (ts as { toMillis: () => number }).toMillis();
    }
    if (
      'seconds' in ts &&
      typeof (ts as { seconds?: unknown }).seconds === 'number'
    ) {
      const sec = (ts as { seconds: number }).seconds;
      const nano =
        'nanoseconds' in ts &&
        typeof (ts as { nanoseconds?: unknown }).nanoseconds === 'number'
          ? (ts as { nanoseconds: number }).nanoseconds
          : 0;
      return sec * 1000 + Math.floor(nano / 1e6);
    }
  }
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Number.MAX_SAFE_INTEGER;
}

export function sortLeaderboard(items: ScoredPrediction[]): ScoredPrediction[] {
  return [...items].sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    if (b.basePoints !== a.basePoints) return b.basePoints - a.basePoints;
    const aTime = getTimestampMillis(a.entry.createdAt);
    const bTime = getTimestampMillis(b.entry.createdAt);
    if (aTime !== bTime) return aTime - bTime;
    return a.entry.accountName.localeCompare(b.entry.accountName, 'id');
  });
}

export function formatWinnerLabel(
  winner: string,
  opponentName: string
): string {
  if (winner === 'Arsenal') return 'Arsenal Menang';
  if (winner === 'Seri') return 'Seri / Imbang';
  if (winner === 'Lawan') return `${opponentName || 'Lawan'} Menang`;
  return '-';
}
