export type GameId =
  | 'fish-shooting'
  | 'fishing'
  | 'cricket'
  | 'car-racing'
  | 'football'
  | 'puzzle'
  | 'arcade-target'
  | 'quiz'
  | 'chess';

export type GameCategory = 'All' | 'Sports' | 'Action' | 'Brain & Board';

export type GameLifecycle = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface GameCatalogItem {
  id: GameId;
  title: string;
  subtitle: string;
  category: Exclude<GameCategory, 'All'>;
  mechanicLabel: string;
  controlsSummary: string;
  description: string;
  rules: string[];
  scoreUnit: string;
  imageUrl?: string;
  accentColor: string;
  urduNote?: string;
}

export interface GameScoreRecord {
  bestScore: number;
  gamesPlayed: number;
  lastScore: number;
  updatedAt: string;
}

export type ScoreBoardMap = Partial<Record<GameId, GameScoreRecord>>;
