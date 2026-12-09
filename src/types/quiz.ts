export type WinnerChoice = 'Arsenal' | 'Seri' | 'Lawan';
export type OfficialWinnerChoice = '' | WinnerChoice;
export type MatchStatus = 'open' | 'finished';
export type BonusMode = 'per_correct' | 'per_category';

export interface MatchQuiz {
  id: string;
  ownerId: string;
  opponentName: string;
  matchTitle: string;
  competition: string;
  venue: string;
  kickoffIso: string;
  autoSyncH2: boolean;
  lastGoogleSyncAt: string;
  status: MatchStatus;
  predictionsClosed: boolean;
  officialWinner: OfficialWinnerChoice;
  officialArsenalScore: number;
  officialOpponentScore: number;
  officialFirstGoalscorer: string;
  bonusMode: BonusMode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PredictionEntry {
  id: string;
  ownerId: string;
  matchId: string;
  submitterUid?: string;
  accountName: string;
  whatsappNumber: string;
  predictedWinner: WinnerChoice;
  predictedArsenalScore: number;
  predictedOpponentScore: number;
  predictedGoalscorer: string;
  isSpecialCustomer: boolean;
  hasExtraChecklist?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScoredPrediction {
  entry: PredictionEntry;
  winnerCorrect: boolean;
  scoreCorrect: boolean;
  scorerCorrect: boolean;
  correctCount: number;
  basePoints: number;
  extraPoints: number;
  totalPoints: number;
}

export interface GoogleFixture {
  opponentName: string;
  matchTitle: string;
  competition: string;
  kickoffIso: string;
  venue: string;
  isHome: boolean;
  hoursUntilKickoff: number;
  withinTwoDays: boolean;
}

export interface ScheduleSource {
  title: string;
  uri: string;
}

export interface ArsenalScheduleResponse {
  fetchedAt: string;
  h2WindowHours: number;
  activeH2Fixture: GoogleFixture | null;
  fixtures: GoogleFixture[];
  sources: ScheduleSource[];
  usedFallback?: boolean;
  fallbackNotice?: string;
}

export const SCHEMA_LIMITS = {
  opponentNameMax: 60,
  matchTitleMax: 100,
  competitionMax: 80,
  venueMax: 100,
  isoMax: 40,
  accountNameMax: 80,
  whatsappMin: 6,
  whatsappMax: 25,
  whatsappPattern: /^[0-9+\-\s()]+$/,
  goalscorerMax: 80,
  minScore: 0,
  maxScore: 20,
} as const;

export interface ArsenalPlayerOption {
  number: number;
  name: string;
  position: 'Penyerang' | 'Gelandang' | 'Bek';
}

export const ARSENAL_SQUAD_2026_2027: readonly ArsenalPlayerOption[] = [
  // Penyerang
  { number: 7, name: 'Bukayo Saka', position: 'Penyerang' },
  { number: 14, name: 'Viktor Gyökeres', position: 'Penyerang' },
  { number: 29, name: 'Kai Havertz', position: 'Penyerang' },
  { number: 20, name: 'Noni Madueke', position: 'Penyerang' },
  { number: 17, name: 'Christos Tzolis', position: 'Penyerang' },
  // Gelandang
  { number: 8, name: 'Martin Ødegaard', position: 'Gelandang' },
  { number: 41, name: 'Declan Rice', position: 'Gelandang' },
  { number: 10, name: 'Eberechi Eze', position: 'Gelandang' },
  { number: 36, name: 'Martín Zubimendi', position: 'Gelandang' },
  { number: 39, name: 'Bruno Guimarães', position: 'Gelandang' },
  { number: 23, name: 'Mikel Merino', position: 'Gelandang' },
  { number: 56, name: 'Max Dowman', position: 'Gelandang' },
  // Bek
  { number: 2, name: 'William Saliba', position: 'Bek' },
  { number: 6, name: 'Gabriel Magalhães', position: 'Bek' },
  { number: 12, name: 'Jurriën Timber', position: 'Bek' },
  { number: 33, name: 'Riccardo Calafiori', position: 'Bek' },
  { number: 4, name: 'Ben White', position: 'Bek' },
  { number: 5, name: 'Piero Hincapié', position: 'Bek' },
  { number: 3, name: 'Cristhian Mosquera', position: 'Bek' },
  { number: 15, name: 'Ezri Konsa', position: 'Bek' },
  { number: 49, name: 'Myles Lewis-Skelly', position: 'Bek' },
];

export const NO_GOAL_OPTION = 'Tidak Ada Gol';

export const ARSENAL_PLAYERS: readonly string[] = [
  ...ARSENAL_SQUAD_2026_2027.map((p) => p.name),
  NO_GOAL_OPTION,
];

export interface UpcomingFixtureSeed {
  opponentName: string;
  matchTitle: string;
  competition: string;
  kickoffIso: string;
  venue: string;
  isHome: boolean;
}

export const ARSENAL_DECEMBER_2026_FIXTURES: readonly UpcomingFixtureSeed[] = [
  {
    opponentName: 'Real Madrid',
    matchTitle: 'Arsenal vs Real Madrid',
    competition: 'UEFA Champions League',
    kickoffIso: '2026-12-09T20:00:00Z',
    venue: 'Emirates Stadium',
    isHome: true,
  },
  {
    opponentName: 'AFC Bournemouth',
    matchTitle: 'Arsenal vs AFC Bournemouth',
    competition: 'Premier League',
    kickoffIso: '2026-12-13T14:00:00Z',
    venue: 'Emirates Stadium',
    isHome: true,
  },
  {
    opponentName: 'Manchester United',
    matchTitle: 'Arsenal vs Manchester United',
    competition: 'Premier League',
    kickoffIso: '2026-12-20T16:30:00Z',
    venue: 'Emirates Stadium',
    isHome: true,
  },
  {
    opponentName: 'Crystal Palace',
    matchTitle: 'Crystal Palace vs Arsenal',
    competition: 'Premier League',
    kickoffIso: '2026-12-27T19:00:00Z',
    venue: 'Selhurst Park',
    isHome: false,
  },
  {
    opponentName: 'Fulham',
    matchTitle: 'Fulham vs Arsenal',
    competition: 'Premier League',
    kickoffIso: '2026-12-30T19:30:00Z',
    venue: 'Craven Cottage',
    isHome: false,
  },
  {
    opponentName: 'Ipswich Town',
    matchTitle: 'Arsenal vs Ipswich Town',
    competition: 'Premier League',
    kickoffIso: '2027-01-02T15:00:00Z',
    venue: 'Emirates Stadium',
    isHome: true,
  },
  {
    opponentName: 'Brentford',
    matchTitle: 'Arsenal vs Brentford',
    competition: 'Premier League',
    kickoffIso: '2027-01-05T19:30:00Z',
    venue: 'Emirates Stadium',
    isHome: true,
  },
  {
    opponentName: 'Bradford City',
    matchTitle: 'Bradford City vs Arsenal',
    competition: 'FA Cup',
    kickoffIso: '2027-01-09T15:00:00Z',
    venue: 'University of Bradford Stadium',
    isHome: false,
  },
  {
    opponentName: 'Real Betis',
    matchTitle: 'Real Betis vs Arsenal',
    competition: 'UEFA Champions League',
    kickoffIso: '2027-01-20T20:00:00Z',
    venue: 'Estadio Benito Villamarín',
    isHome: false,
  },
  {
    opponentName: 'Sabah FK',
    matchTitle: 'Arsenal vs Sabah FK',
    competition: 'UEFA Champions League',
    kickoffIso: '2027-01-27T20:00:00Z',
    venue: 'Emirates Stadium',
    isHome: true,
  },
];

export const ARSENAL_UPCOMING_FIXTURES = ARSENAL_DECEMBER_2026_FIXTURES;
export const DEFAULT_ACTIVE_FIXTURE = ARSENAL_DECEMBER_2026_FIXTURES[0];

export const POINTS_WINNER = 1;
export const POINTS_SCORE = 2;
export const POINTS_SCORER = 2;
export const POINTS_EXTRA_CHECKLIST = 1;
