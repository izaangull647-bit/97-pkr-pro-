import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameLifecycle } from '../types/arcade';
import { arcadeAudio } from '../utils/sound';

interface FishingGameProps {
  bestScore: number;
  onGameEnd: (score: number) => void;
}

type CastStage = 'IDLE' | 'CHARGING' | 'WAITING' | 'BITING' | 'REELING';

interface CaughtFish {
  id: number;
  name: string;
  weightKg: number;
  points: number;
  rarity: string;
}

interface SwimmingFish {
  x: number;
  y: number;
  vx: number;
  size: number;
  color: string;
  name: string;
  points: number;
  weightBase: number;
  rarity: string;
}

const SPECIES: Omit<SwimmingFish, 'x' | 'y' | 'vx'>[] = [
  { size: 18, color: '#94A3B8', name: 'Silver Perch', points: 25, weightBase: 0.9, rarity: 'Common' },
  { size: 22, color: '#38BDF8', name: 'Lake Trout', points: 45, weightBase: 1.8, rarity: 'Common' },
  { size: 26, color: '#F59E0B', name: 'Golden Koi', points: 85, weightBase: 2.6, rarity: 'Uncommon' },
  { size: 32, color: '#A855F7', name: 'Royal Pike', points: 130, weightBase: 4.2, rarity: 'Rare' },
  { size: 38, color: '#FDE047', name: 'Emperor Catfish', points: 220, weightBase: 7.5, rarity: 'Trophy' },
];

export const FishingGame: React.FC<FishingGameProps> = ({ bestScore, onGameEnd }) => {
  const [phase, setPhase] = useState<GameLifecycle>('TITLE_MENU');
  const [stage, setStage] = useState<CastStage>('IDLE');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(90);
  const [castPower, setCastPower] = useState(0);
  const [tension, setTension] = useState(20);
  const [reelProgress, setReelProgress] = useState(0);
  const [statusText, setStatusText] = useState('Hold Cast Line to charge your throw.');
  const [catchLog, setCatchLog] = useState<CaughtFish[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const holdingReelRef = useRef(false);

  const stateRef = useRef({
    phase: 'TITLE_MENU' as GameLifecycle,
    stage: 'IDLE' as CastStage,
    score: 0,
    timeLeft: 90,
    castPower: 0,
    castDir: 1,
    bobberX: 180,
    bobberY: 165,
    hookDepthY: 220,
    biteTimer: 0,
    biteWindow: 0,
    tension: 20,
    reelProgress: 0,
    activeFish: null as SwimmingFish | null,
    fishPool: [] as SwimmingFish[],
    rippleRadius: 0,
    nextCatchId: 1,
  });

  const initFishPool = () => {
    const pool: SwimmingFish[] = [];
    for (let i = 0; i < 8; i++) {
      const spec = SPECIES[Math.floor(Math.random() * SPECIES.length)];
      const dir = Math.random() > 0.5 ? 1 : -1;
      pool.push({
        ...spec,
        x: 220 + Math.random() * 440,
        y: 195 + Math.random() * 175,
        vx: dir * (0.7 + Math.random() * 1.1),
      });
    }
    return pool;
  };

  const finishSession = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'GAME_OVER';
    s.stage = 'IDLE';
    holdingReelRef.current = false;
    setPhase('GAME_OVER');
    setStage('IDLE');
    arcadeAudio.fanfare();
    onGameEnd(s.score);
  }, [onGameEnd]);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.stage = 'IDLE';
    s.score = 0;
    s.timeLeft = 90;
    s.castPower = 0;
    s.tension = 20;
    s.reelProgress = 0;
    s.activeFish = null;
    s.fishPool = initFishPool();
    holdingReelRef.current = false;

    setPhase('PLAYING');
    setStage('IDLE');
    setScore(0);
    setTimeLeft(90);
    setCastPower(0);
    setTension(20);
    setReelProgress(0);
    setCatchLog([]);
    setStatusText('Hold "Cast Line" to throw your bobber into deeper water.');
    arcadeAudio.click();
  }, []);

  // Countdown timer
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const timer = window.setInterval(() => {
      const s = stateRef.current;
      if (s.phase !== 'PLAYING') return;
      s.timeLeft -= 1;
      setTimeLeft(s.timeLeft);
      if (s.timeLeft <= 0) {
        finishSession();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, finishSession]);

  const beginCharge = () => {
    const s = stateRef.current;
    if (s.phase !== 'PLAYING' || s.stage !== 'IDLE') return;
    s.stage = 'CHARGING';
    s.castPower = 10;
    s.castDir = 1;
    setStage('CHARGING');
    setStatusText('Release to cast!');
  };

  const releaseCast = () => {
    const s = stateRef.current;
    if (s.phase !== 'PLAYING' || s.stage !== 'CHARGING') return;
    s.stage = 'WAITING';
    const powerNorm = s.castPower / 100;
    s.bobberX = 240 + powerNorm * 400;
    s.bobberY = 165;
    s.hookDepthY = 200 + powerNorm * 165;
    s.biteTimer = 45 + Math.floor(Math.random() * 85);
    s.rippleRadius = 4;
    setStage('WAITING');
    setStatusText('Bobber in the water... watch for ripples!');
    arcadeAudio.splash();
  };

  const hookFish = () => {
    const s = stateRef.current;
    if (s.phase !== 'PLAYING' || s.stage !== 'BITING') return;
    s.stage = 'REELING';
    s.tension = 30;
    s.reelProgress = 12;
    setStage('REELING');
    setTension(30);
    setReelProgress(12);
    setStatusText('Fish hooked! Hold Reel In — release if tension turns red!');
    arcadeAudio.score();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tick = () => {
      const s = stateRef.current;
      const w = canvas.width;
      const h = canvas.height;

      // Update fish swimming
      s.fishPool.forEach((f) => {
        f.x += f.vx;
        if (f.x < 190 || f.x > w - 35) f.vx *= -1;
      });

      if (s.phase === 'PLAYING') {
        if (s.stage === 'CHARGING') {
          s.castPower += s.castDir * 2.4;
          if (s.castPower >= 100) {
            s.castPower = 100;
            s.castDir = -1;
          } else if (s.castPower <= 8) {
            s.castPower = 8;
            s.castDir = 1;
          }
          setCastPower(Math.round(s.castPower));
        } else if (s.stage === 'WAITING') {
          s.rippleRadius = (s.rippleRadius + 0.35) % 24;
          s.biteTimer -= 1;
          if (s.biteTimer <= 0) {
            // Pick fish weighted by depth
            const depthBonus = s.castPower > 65 ? 1 : 0;
            const idx = Math.min(
              SPECIES.length - 1,
              Math.floor(Math.random() * (SPECIES.length - 1)) + depthBonus
            );
            const spec = SPECIES[idx];
            s.activeFish = {
              ...spec,
              x: s.bobberX,
              y: s.hookDepthY,
              vx: 1,
            };
            s.stage = 'BITING';
            s.biteWindow = 80;
            setStage('BITING');
            setStatusText(`BITE! Press "Hook Fish" now!`);
            arcadeAudio.hit();
          }
        } else if (s.stage === 'BITING') {
          s.biteWindow -= 1;
          if (s.biteWindow <= 0) {
            s.stage = 'IDLE';
            s.activeFish = null;
            setStage('IDLE');
            setStatusText('The fish slipped off the hook! Cast again.');
            arcadeAudio.error();
          }
        } else if (s.stage === 'REELING') {
          const fishResistance = (s.activeFish?.size ?? 20) * 0.025;
          if (holdingReelRef.current) {
            s.tension += 1.05 + fishResistance;
            s.reelProgress += 1.18 - fishResistance * 0.25;
          } else {
            s.tension = Math.max(8, s.tension - 1.35);
            s.reelProgress = Math.max(0, s.reelProgress - 0.22);
          }

          setTension(Math.min(100, Math.round(s.tension)));
          setReelProgress(Math.min(100, Math.round(s.reelProgress)));

          if (s.tension >= 100) {
            // Line snapped
            holdingReelRef.current = false;
            s.stage = 'IDLE';
            s.activeFish = null;
            setStage('IDLE');
            setStatusText('Line snapped from too much tension! Cast again.');
            arcadeAudio.error();
          } else if (s.reelProgress >= 100 && s.activeFish) {
            // Landed catch!
            holdingReelRef.current = false;
            const caught = s.activeFish;
            const weight = Number((caught.weightBase * (0.85 + Math.random() * 0.45)).toFixed(2));
            const bonus = Math.round(weight * 12);
            const totalPts = caught.points + bonus;
            s.score += totalPts;
            s.stage = 'IDLE';
            s.activeFish = null;

            setScore(s.score);
            setStage('IDLE');
            setCatchLog((prev) => [
              {
                id: s.nextCatchId++,
                name: caught.name,
                weightKg: weight,
                points: totalPts,
                rarity: caught.rarity,
              },
              ...prev.slice(0, 9),
            ]);
            setStatusText(`Landed ${caught.name} (${weight} kg) for +${totalPts} pts!`);
            arcadeAudio.fanfare();
          }
        }
      }

      // Draw Sky & Mountains
      const sky = ctx.createLinearGradient(0, 0, 0, 165);
      sky.addColorStop(0, '#0F172A');
      sky.addColorStop(0.55, '#1E3A5F');
      sky.addColorStop(1, '#F59E0B');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, 165);

      // Sun
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(540, 128, 34, 0, Math.PI * 2);
      ctx.fill();

      // Mountain silhouettes
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(0, 165);
      ctx.lineTo(130, 88);
      ctx.lineTo(270, 145);
      ctx.lineTo(410, 72);
      ctx.lineTo(560, 138);
      ctx.lineTo(720, 95);
      ctx.lineTo(720, 165);
      ctx.closePath();
      ctx.fill();

      // Lake Water
      const water = ctx.createLinearGradient(0, 165, 0, h);
      water.addColorStop(0, '#0E7490');
      water.addColorStop(0.4, '#0F4C5C');
      water.addColorStop(1, '#082F49');
      ctx.fillStyle = water;
      ctx.fillRect(0, 165, w, h - 165);

      // Wooden Dock
      ctx.fillStyle = '#78350F';
      ctx.fillRect(0, 148, 165, 16);
      ctx.fillStyle = '#451A03';
      ctx.fillRect(28, 164, 14, 52);
      ctx.fillRect(118, 164, 14, 52);

      // Angler + Rod
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(92, 114, 16, 34);
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath();
      ctx.arc(100, 105, 9, 0, Math.PI * 2);
      ctx.fill();

      const rodTipX = 165;
      const rodTipY = s.stage === 'REELING' ? 98 : 84;
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(106, 126);
      ctx.quadraticCurveTo(136, 92, rodTipX, rodTipY);
      ctx.stroke();

      // Underwater swimming fish
      s.fishPool.forEach((f) => {
        ctx.save();
        ctx.translate(f.x, f.y);
        if (f.vx < 0) ctx.scale(-1, 1);
        ctx.fillStyle = f.color;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.ellipse(0, 0, f.size, f.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-f.size, 0);
        ctx.lineTo(-f.size - 10, -7);
        ctx.lineTo(-f.size - 10, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // Active cast line & bobber
      if (s.stage === 'WAITING' || s.stage === 'BITING' || s.stage === 'REELING') {
        const currentBobberX =
          s.stage === 'REELING'
            ? s.bobberX - (s.bobberX - 185) * (s.reelProgress / 100)
            : s.bobberX;
        const bobberDip = s.stage === 'BITING' ? Math.sin(Date.now() * 0.03) * 8 + 6 : 0;

        ctx.strokeStyle = 'rgba(241, 245, 249, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rodTipX, rodTipY);
        ctx.lineTo(currentBobberX, s.bobberY + bobberDip);
        ctx.lineTo(currentBobberX, s.hookDepthY);
        ctx.stroke();

        // Surface ripples
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(currentBobberX, 168, 8 + s.rippleRadius, 4, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Red & white bobber
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(currentBobberX, s.bobberY + bobberDip, 7, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(currentBobberX, s.bobberY + bobberDip, 7, 0, Math.PI);
        ctx.fill();

        if (s.stage === 'BITING') {
          ctx.fillStyle = '#FDE047';
          ctx.font = '700 18px "Bricolage Grotesque", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('BITE!', currentBobberX, 140);
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-[#131C31] border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 bg-[#0E1629] tabular-nums">
          <div className="flex items-center gap-6">
            <div>
              <div className="text-xs text-slate-400">Score</div>
              <div className="font-mono text-xl font-bold text-white">{score}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Time Left</div>
              <div className="font-mono text-xl font-bold text-amber-400">{timeLeft}s</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Catches</div>
              <div className="font-mono text-xl font-bold text-cyan-400">{catchLog.length}</div>
            </div>
          </div>

          <div className="text-xs font-medium text-sky-300 truncate max-w-xs">{statusText}</div>
        </div>

        <div className="relative aspect-[16/9] w-full bg-[#082F49]">
          <canvas ref={canvasRef} width={720} height={405} className="w-full h-full block" />

          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold text-white">Lakefront Cast Fishing</h2>
                <p className="text-sm text-slate-300">
                  Hold Cast to reach deeper waters where rare trophy fish swim. Hook on the splash, then reel smoothly without snapping your line!
                </p>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg transition-colors"
                >
                  Start Fishing (90s)
                </button>
              </div>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <div className="text-xs font-semibold text-sky-400">TRIP COMPLETE</div>
                <h2 className="font-display text-3xl font-bold text-white tabular-nums">{score} pts</h2>
                <p className="text-sm text-slate-300">
                  You landed {catchLog.length} fish before sunset.
                </p>
                <div className="text-xs text-slate-400 tabular-nums">
                  Personal Best: <span className="font-mono text-white font-semibold">{bestScore} pts</span>
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
                >
                  Fish Again
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Interactive Cast / Reel Controls */}
        <div className="p-4 bg-[#0E1629] border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex-1 w-full space-y-2">
            {stage === 'REELING' ? (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Reel Progress</span>
                    <span className="font-mono">{reelProgress}%</span>
                  </div>
                  <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-400" style={{ width: `${reelProgress}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Line Tension</span>
                    <span className={`font-mono ${tension > 78 ? 'text-red-400' : 'text-slate-300'}`}>
                      {tension}%
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-colors ${
                        tension > 78 ? 'bg-red-500' : tension > 55 ? 'bg-amber-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${tension}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>Cast Distance Power</span>
                  <span className="font-mono">{castPower}%</span>
                </div>
                <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${castPower}%` }} />
                </div>
              </div>
            )}
          </div>

          <div className="shrink-0">
            {(stage === 'IDLE' || stage === 'CHARGING') && (
              <button
                type="button"
                onMouseDown={beginCharge}
                onMouseUp={releaseCast}
                onMouseLeave={releaseCast}
                onTouchStart={(e) => {
                  e.preventDefault();
                  beginCharge();
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  releaseCast();
                }}
                className="px-6 py-2.5 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors select-none"
              >
                {stage === 'CHARGING' ? 'Release to Cast!' : 'Hold to Cast Line'}
              </button>
            )}

            {stage === 'WAITING' && (
              <button
                type="button"
                disabled
                className="px-6 py-2.5 text-sm font-semibold text-slate-400 bg-slate-800 rounded-lg cursor-not-allowed"
              >
                Waiting for Bite...
              </button>
            )}

            {stage === 'BITING' && (
              <button
                type="button"
                onClick={hookFish}
                className="px-6 py-2.5 text-sm font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors"
              >
                Hook Fish Now!
              </button>
            )}

            {stage === 'REELING' && (
              <button
                type="button"
                onMouseDown={() => {
                  holdingReelRef.current = true;
                }}
                onMouseUp={() => {
                  holdingReelRef.current = false;
                }}
                onMouseLeave={() => {
                  holdingReelRef.current = false;
                }}
                onTouchStart={(e) => {
                  e.preventDefault();
                  holdingReelRef.current = true;
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  holdingReelRef.current = false;
                }}
                className="px-6 py-2.5 text-sm font-bold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg transition-colors select-none"
              >
                Hold to Reel In
              </button>
            )}
          </div>
        </div>
      </div>

      <aside className="lg:col-span-4 bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-lg font-bold text-white">Catch Bucket</h3>
        {catchLog.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-xl">
            Your landed fish will appear here.
          </div>
        ) : (
          <ul className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {catchLog.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-3 p-3 bg-[#0E1629] border border-slate-800/80 rounded-lg text-xs"
              >
                <div>
                  <div className="font-semibold text-white">{c.name}</div>
                  <div className="text-slate-400 mt-0.5">
                    {c.rarity} <span aria-hidden="true">·</span> {c.weightKg} kg
                  </div>
                </div>
                <span className="font-mono font-bold text-amber-400 tabular-nums">+{c.points}</span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
};
