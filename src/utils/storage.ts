import { GameId, GameScoreRecord, ScoreBoardMap } from '../types/arcade';

const STORAGE_KEY = 'playmela_arcade_scores_v1';

export function loadScoreBoard(): ScoreBoardMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as ScoreBoardMap;
  } catch {
    return {};
  }
}

export function recordGameScore(gameId: GameId, score: number): ScoreBoardMap {
  const current = loadScoreBoard();
  const prev: GameScoreRecord | undefined = current[gameId];
  const normalized = Math.max(0, Math.round(score));

  const next: ScoreBoardMap = {
    ...current,
    [gameId]: {
      bestScore: prev ? Math.max(prev.bestScore, normalized) : normalized,
      gamesPlayed: (prev?.gamesPlayed ?? 0) + 1,
      lastScore: normalized,
      updatedAt: new Date().toISOString(),
    },
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors cleanly
  }
  return next;
}

export function clearAllScores(): ScoreBoardMap {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return {};
}
