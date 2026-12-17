/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useMemo, useState } from 'react';
import { GameFrame } from './components/GameFrame';
import { LobbyView } from './components/LobbyView';
import { GAME_CATALOG } from './data/games';
import { CarRacingGame } from './games/CarRacingGame';
import { ChessGame } from './games/ChessGame';
import { CricketGame } from './games/CricketGame';
import { FishingGame } from './games/FishingGame';
import { FishShootingGame } from './games/FishShootingGame';
import { FootballGame } from './games/FootballGame';
import { PuzzleGame } from './games/PuzzleGame';
import { QuizGame } from './games/QuizGame';
import { TargetArcadeGame } from './games/TargetArcadeGame';
import { GameId, ScoreBoardMap } from './types/arcade';
import { arcadeAudio } from './utils/sound';
import { clearAllScores, loadScoreBoard, recordGameScore } from './utils/storage';

export default function App() {
  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [scores, setScores] = useState<ScoreBoardMap>(() => loadScoreBoard());
  const [muted, setMuted] = useState<boolean>(() => arcadeAudio.isMuted());
  const [restartKey, setRestartKey] = useState(0);

  const activeGame = useMemo(
    () => GAME_CATALOG.find((g) => g.id === activeGameId) ?? null,
    [activeGameId]
  );

  const handleToggleMute = useCallback(() => {
    const nextMuted = arcadeAudio.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleGameEnd = useCallback(
    (score: number) => {
      if (!activeGameId) return;
      const updated = recordGameScore(activeGameId, score);
      setScores(updated);
    },
    [activeGameId]
  );

  const handleResetScores = useCallback(() => {
    setScores(clearAllScores());
  }, []);

  const handleSelectGame = useCallback((gameId: GameId) => {
    arcadeAudio.click();
    setActiveGameId(gameId);
    setRestartKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (!activeGame) {
    return (
      <LobbyView
        scores={scores}
        muted={muted}
        onToggleMute={handleToggleMute}
        onSelectGame={handleSelectGame}
        onResetScores={handleResetScores}
      />
    );
  }

  const bestScore = scores[activeGame.id]?.bestScore ?? 0;

  return (
    <GameFrame
      game={activeGame}
      scoreRecord={scores[activeGame.id]}
      muted={muted}
      onToggleMute={handleToggleMute}
      onBack={() => {
        arcadeAudio.click();
        setActiveGameId(null);
      }}
      onRestart={() => {
        arcadeAudio.click();
        setRestartKey((k) => k + 1);
      }}
    >
      <div key={`${activeGame.id}-${restartKey}`}>
        {activeGame.id === 'fish-shooting' && (
          <FishShootingGame bestScore={bestScore} onGameEnd={handleGameEnd} />
        )}
        {activeGame.id === 'fishing' && (
          <FishingGame bestScore={bestScore} onGameEnd={handleGameEnd} />
        )}
        {activeGame.id === 'cricket' && (
          <CricketGame bestScore={bestScore} onGameEnd={handleGameEnd} />
        )}
        {activeGame.id === 'car-racing' && (
          <CarRacingGame bestScore={bestScore} onGameEnd={handleGameEnd} />
        )}
        {activeGame.id === 'football' && (
          <FootballGame bestScore={bestScore} onGameEnd={handleGameEnd} />
        )}
        {activeGame.id === 'puzzle' && (
          <PuzzleGame bestScore={bestScore} onGameEnd={handleGameEnd} />
        )}
        {activeGame.id === 'arcade-target' && (
          <TargetArcadeGame bestScore={bestScore} onGameEnd={handleGameEnd} />
        )}
        {activeGame.id === 'quiz' && (
          <QuizGame bestScore={bestScore} onGameEnd={handleGameEnd} />
        )}
        {activeGame.id === 'chess' && (
          <ChessGame bestScore={bestScore} onGameEnd={handleGameEnd} />
        )}
      </div>
    </GameFrame>
  );
}
