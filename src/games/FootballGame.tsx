import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameLifecycle } from '../types/arcade';
import { arcadeAudio } from '../utils/sound';

interface FootballGameProps {
  bestScore: number;
  onGameEnd: (score: number) => void;
}

type TurnRole = 'STRIKER' | 'KEEPER';
type DiveZone = 'LEFT' | 'CENTER' | 'RIGHT';

interface KickRecord {
  round: number;
  youScored: boolean | null;
  botScored: boolean | null;
}

export const FootballGame: React.FC<FootballGameProps> = ({ bestScore, onGameEnd }) => {
  const [phase, setPhase] = useState<GameLifecycle>('TITLE_MENU');
  const [role, setRole] = useState<TurnRole>('STRIKER');
  const [round, setRound] = useState(1);
  const [youGoals, setYouGoals] = useState(0);
  const [botGoals, setBotGoals] = useState(0);
  const [banner, setBanner] = useState('Pick a corner of the net to shoot!');
  const [records, setRecords] = useState<KickRecord[]>([]);
  const [locked, setLocked] = useState(false);

  // Visual animation states
  const [ballPos, setBallPos] = useState<{ x: number; y: number; scale: number }>({
    x: 50,
    y: 84,
    scale: 1,
  });
  const [keeperZone, setKeeperZone] = useState<DiveZone>('CENTER');
  const [telegraphZone, setTelegraphZone] = useState<DiveZone | null>(null);

  const timeoutRef = useRef<number | null>(null);
  const clearTimers = () => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
  };

  useEffect(() => clearTimers, []);

  const finishMatch = useCallback(
    (finalYou: number, finalBot: number) => {
      setPhase('GAME_OVER');
      setLocked(false);
      const won = finalYou > finalBot;
      const points = finalYou * 40 + (won ? 100 : 20);
      if (won) {
        arcadeAudio.fanfare();
        setBanner(`Cup Champions! ${finalYou} - ${finalBot} (+100 win bonus)`);
      } else {
        arcadeAudio.error();
        setBanner(`Final Whistle: ${finalYou} - ${finalBot}`);
      }
      onGameEnd(points);
    },
    [onGameEnd]
  );

  const setupDefenseTurn = useCallback((nextRound: number) => {
    setRole('KEEPER');
    setBallPos({ x: 50, y: 84, scale: 1 });
    setKeeperZone('CENTER');
    const botTarget: DiveZone = (['LEFT', 'CENTER', 'RIGHT'] as DiveZone[])[
      Math.floor(Math.random() * 3)
    ];
    setTelegraphZone(botTarget);
    setBanner(`Round ${nextRound} Defense: Watch the striker's eyes and dive!`);
    setLocked(false);
  }, []);

  const startGame = useCallback(() => {
    clearTimers();
    setPhase('PLAYING');
    setRole('STRIKER');
    setRound(1);
    setYouGoals(0);
    setBotGoals(0);
    setRecords([]);
    setBallPos({ x: 50, y: 84, scale: 1 });
    setKeeperZone('CENTER');
    setTelegraphZone(null);
    setLocked(false);
    setBanner('Round 1 Attack: Click anywhere inside the goal to shoot!');
    arcadeAudio.click();
  }, []);

  const handleStrikerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (phase !== 'PLAYING' || role !== 'STRIKER' || locked) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * 100;
    const relY = ((e.clientY - rect.top) / rect.height) * 100;

    // Goal frame occupies roughly X: 18..82, Y: 14..54
    const clampedX = Math.max(20, Math.min(80, relX));
    const clampedY = Math.max(17, Math.min(51, relY));

    setLocked(true);
    const botDive: DiveZone = (['LEFT', 'CENTER', 'RIGHT'] as DiveZone[])[
      Math.floor(Math.random() * 3)
    ];
    setKeeperZone(botDive);
    setBallPos({ x: clampedX, y: clampedY, scale: 0.62 });

    const shotZone: DiveZone = clampedX < 39 ? 'LEFT' : clampedX > 61 ? 'RIGHT' : 'CENTER';
    // Top corners are harder for keeper even if guessing right
    const isTopCorner = clampedY < 27 && (shotZone === 'LEFT' || shotZone === 'RIGHT');
    const saved = botDive === shotZone && (!isTopCorner || Math.random() < 0.35);

    const nextYou = youGoals + (saved ? 0 : 1);
    if (saved) {
      arcadeAudio.hit();
      setBanner('SAVED! The goalkeeper guessed your corner!');
    } else {
      arcadeAudio.score();
      setBanner('GOAL! Placed right past the keeper!');
    }
    setYouGoals(nextYou);
    setRecords((prev) => [...prev, { round, youScored: !saved, botScored: null }]);

    timeoutRef.current = window.setTimeout(() => {
      setupDefenseTurn(round);
    }, 1150);
  };

  const handleKeeperDive = (dive: DiveZone) => {
    if (phase !== 'PLAYING' || role !== 'KEEPER' || locked) return;
    setLocked(true);
    const targetZone = telegraphZone ?? 'CENTER';
    setKeeperZone(dive);

    const targetX = targetZone === 'LEFT' ? 27 : targetZone === 'RIGHT' ? 73 : 50;
    const targetY = 24 + Math.random() * 20;
    setBallPos({ x: targetX, y: targetY, scale: 0.62 });

    const saved = dive === targetZone;
    const nextBot = botGoals + (saved ? 0 : 1);
    if (saved) {
      arcadeAudio.score();
      setBanner('WHAT A SAVE! Clean parry!');
    } else {
      arcadeAudio.error();
      setBanner('Opponent scores into the net.');
    }
    setBotGoals(nextBot);
    setRecords((prev) =>
      prev.map((r, idx) => (idx === prev.length - 1 ? { ...r, botScored: !saved } : r))
    );

    timeoutRef.current = window.setTimeout(() => {
      // Check shootout completion (5 rounds + sudden death if tied)
      const finishedFive = round >= 5;
      if (finishedFive && youGoals !== nextBot) {
        finishMatch(youGoals, nextBot);
      } else {
        const nextRound = round + 1;
        setRound(nextRound);
        setRole('STRIKER');
        setBallPos({ x: 50, y: 84, scale: 1 });
        setKeeperZone('CENTER');
        setTelegraphZone(null);
        setLocked(false);
        setBanner(
          nextRound > 5
            ? `Sudden Death Round ${nextRound}: Click goal to shoot!`
            : `Round ${nextRound} Attack: Click goal to shoot!`
        );
      }
    }, 1200);
  };

  const keeperTranslate =
    keeperZone === 'LEFT' ? '-translate-x-28 -rotate-12' : keeperZone === 'RIGHT' ? 'translate-x-28 rotate-12' : 'translate-x-0';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-[#131C31] border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 bg-[#0E1629] tabular-nums">
          <div className="flex items-center gap-6">
            <div>
              <div className="text-xs text-slate-400">You</div>
              <div className="font-mono text-2xl font-bold text-emerald-400">{youGoals}</div>
            </div>
            <div className="text-slate-600 font-bold text-lg">-</div>
            <div>
              <div className="text-xs text-slate-400">Rival</div>
              <div className="font-mono text-2xl font-bold text-rose-400">{botGoals}</div>
            </div>
            <div className="pl-4 border-l border-slate-800">
              <div className="text-xs text-slate-400">Round</div>
              <div className="font-mono text-lg font-bold text-white">
                {round > 5 ? `SD ${round - 5}` : `${round}/5`}
              </div>
            </div>
          </div>

          <div className="text-xs font-medium text-amber-300">{banner}</div>
        </div>

        {/* Stadium Pitch Interactive Stage */}
        <div
          onClick={handleStrikerClick}
          className={`relative aspect-[16/10] w-full overflow-hidden select-none ${
            phase === 'PLAYING' && role === 'STRIKER' && !locked ? 'cursor-crosshair' : 'cursor-default'
          }`}
          style={{
            background:
              'linear-gradient(180deg, #0F172A 0%, #1E293B 24%, #15803D 25%, #166534 100%)',
          }}
        >
          {/* Stadium crowd strip */}
          <div className="absolute inset-x-0 top-0 h-[24%] bg-[#0F172A] border-b-4 border-emerald-700/60 flex items-end justify-around pb-2 opacity-60">
            {Array.from({ length: 18 }).map((_, i) => (
              <div
                key={i}
                className="w-3 h-4 rounded-t-full"
                style={{ backgroundColor: i % 3 === 0 ? '#38BDF8' : i % 2 === 0 ? '#F59E0B' : '#94A3B8' }}
              />
            ))}
          </div>

          {/* Penalty box lines */}
          <div className="absolute left-[12%] right-[12%] top-[48%] bottom-[6%] border-2 border-white/40 border-b-0 pointer-events-none" />

          {/* Goal frame */}
          <div className="absolute left-[18%] right-[18%] top-[14%] h-[40%] border-4 border-white border-b-0 rounded-t-sm bg-slate-950/35 pointer-events-none">
            {/* Net mesh */}
            <div
              className="w-full h-full opacity-25"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}
            />

            {/* Keeper telegraph cue on defense */}
            {role === 'KEEPER' && !locked && telegraphZone && (
              <div
                className={`absolute bottom-3 w-4 h-4 rounded-full bg-amber-400/80 animate-ping ${
                  telegraphZone === 'LEFT'
                    ? 'left-[14%]'
                    : telegraphZone === 'RIGHT'
                    ? 'right-[14%]'
                    : 'left-1/2 -translate-x-1/2'
                }`}
              />
            )}

            {/* Goalkeeper figure */}
            <div
              className={`absolute bottom-1 left-1/2 -translate-x-1/2 transition-transform duration-300 ease-out flex flex-col items-center ${keeperTranslate}`}
            >
              <div className="w-6 h-6 rounded-full bg-amber-200 border-2 border-slate-900" />
              <div className="w-12 h-14 bg-rose-500 rounded-md border-2 border-white flex items-center justify-center text-[10px] font-bold text-white">
                GK
              </div>
            </div>
          </div>

          {/* Soccer ball */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out pointer-events-none"
            style={{
              left: `${ballPos.x}%`,
              top: `${ballPos.y}%`,
              transform: `translate(-50%, -50%) scale(${ballPos.scale})`,
            }}
          >
            <div className="w-11 h-11 rounded-full bg-white border-2 border-slate-900 shadow-lg flex items-center justify-center">
              <div className="w-4 h-4 bg-slate-900 rotate-45 rounded-xs" />
            </div>
          </div>

          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold text-white">Penalty Cup Shootout</h2>
                <p className="text-sm text-slate-300">
                  Alternate between Striker and Goalkeeper across 5 intense cup rounds. Aim top corners to beat the keeper, then read the shimmer cue to dive and save!
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startGame();
                  }}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors"
                >
                  Kick Off Shootout
                </button>
              </div>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <div className="text-xs font-semibold text-amber-400">
                  {youGoals > botGoals ? 'CHAMPIONS' : 'FULL TIME'}
                </div>
                <h2 className="font-display text-3xl font-bold text-white tabular-nums">
                  {youGoals} - {botGoals}
                </h2>
                <p className="text-sm text-slate-300">{banner}</p>
                <div className="text-xs text-slate-400 tabular-nums">
                  Best Score: <span className="font-mono text-white font-semibold">{bestScore} pts</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startGame();
                  }}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
                >
                  Play New Final
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Role Action Footer */}
        <div className="p-4 bg-[#0E1629] border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-300">
            Active Role:{' '}
            <strong className={role === 'STRIKER' ? 'text-emerald-400' : 'text-amber-400'}>
              {role === 'STRIKER' ? 'Striker (Click Goal)' : 'Goalkeeper (Choose Dive)'}
            </strong>
          </div>

          {role === 'KEEPER' && phase === 'PLAYING' ? (
            <div className="flex items-center gap-2">
              {(['LEFT', 'CENTER', 'RIGHT'] as DiveZone[]).map((z) => (
                <button
                  key={z}
                  type="button"
                  disabled={locked}
                  onClick={() => handleKeeperDive(z)}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 rounded-lg transition-colors"
                >
                  Dive {z[0] + z.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          ) : (
            <div className="text-xs text-slate-400">
              Tip: Top left and top right corners beat most keeper dives.
            </div>
          )}
        </div>
      </div>

      {/* Shootout Scorecard */}
      <aside className="lg:col-span-4 bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-lg font-bold text-white">Shootout Sheet</h3>
        {records.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-xl">
            Kick results will fill in after Round 1.
          </div>
        ) : (
          <div className="space-y-2">
            {records.map((rec) => (
              <div
                key={rec.round}
                className="flex items-center justify-between p-3 bg-[#0E1629] border border-slate-800/80 rounded-lg text-xs tabular-nums"
              >
                <span className="font-medium text-slate-300">Round {rec.round}</span>
                <div className="flex items-center gap-4">
                  <span className={rec.youScored ? 'text-emerald-400 font-semibold' : 'text-rose-400'}>
                    You: {rec.youScored ? 'GOAL' : 'MISS'}
                  </span>
                  <span
                    className={
                      rec.botScored === null
                        ? 'text-slate-500'
                        : rec.botScored
                        ? 'text-rose-400 font-semibold'
                        : 'text-emerald-400'
                    }
                  >
                    Rival: {rec.botScored === null ? '—' : rec.botScored ? 'GOAL' : 'SAVED'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
};
