import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { GameLifecycle } from '../types/arcade';
import { arcadeAudio } from '../utils/sound';

interface TargetArcadeGameProps {
  bestScore: number;
  onGameEnd: (score: number) => void;
}

interface GalleryTarget {
  id: number;
  x: number;
  y: number;
  vx: number;
  radius: number;
  kind: 'BULLSEYE' | 'GOLD' | 'DECOY';
  rail: number;
}

interface HitFeedback {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const RAIL_Y = [95, 200, 305];
const MAX_DARTS = 6;

export const TargetArcadeGame: React.FC<TargetArcadeGameProps> = ({ bestScore, onGameEnd }) => {
  const [phase, setPhase] = useState<GameLifecycle>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [darts, setDarts] = useState(MAX_DARTS);
  const [streak, setStreak] = useState(0);
  const [accuracy, setAccuracy] = useState(100);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const stateRef = useRef({
    phase: 'TITLE_MENU' as GameLifecycle,
    score: 0,
    timeLeft: 60,
    darts: MAX_DARTS,
    streak: 0,
    shotsFired: 0,
    shotsHit: 0,
    targets: [] as GalleryTarget[],
    feedbacks: [] as HitFeedback[],
    spawnTimer: 10,
    nextId: 1,
    aimX: 360,
    aimY: 200,
  });

  const spawnTarget = useCallback((w: number) => {
    const s = stateRef.current;
    const rail = Math.floor(Math.random() * 3);
    const fromLeft = rail !== 1;
    const roll = Math.random();
    const kind: GalleryTarget['kind'] = roll < 0.16 ? 'DECOY' : roll < 0.36 ? 'GOLD' : 'BULLSEYE';
    const speedBase = rail === 0 ? 3.2 : rail === 1 ? 2.5 : 1.9;

    s.targets.push({
      id: s.nextId++,
      x: fromLeft ? -45 : w + 45,
      y: RAIL_Y[rail],
      vx: (fromLeft ? 1 : -1) * (speedBase + Math.random() * 1.3),
      radius: kind === 'GOLD' ? 24 : 32,
      kind,
      rail,
    });
  }, []);

  const endGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'GAME_OVER';
    setPhase('GAME_OVER');
    arcadeAudio.fanfare();
    onGameEnd(s.score);
  }, [onGameEnd]);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.score = 0;
    s.timeLeft = 60;
    s.darts = MAX_DARTS;
    s.streak = 0;
    s.shotsFired = 0;
    s.shotsHit = 0;
    s.targets = [];
    s.feedbacks = [];
    s.spawnTimer = 10;

    for (let i = 0; i < 4; i++) {
      spawnTarget(720);
      s.targets[i].x = 120 + i * 160;
    }

    setPhase('PLAYING');
    setScore(0);
    setTimeLeft(60);
    setDarts(MAX_DARTS);
    setStreak(0);
    setAccuracy(100);
    arcadeAudio.click();
  }, [spawnTarget]);

  const reloadDarts = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'PLAYING' || s.darts === MAX_DARTS) return;
    s.darts = MAX_DARTS;
    setDarts(MAX_DARTS);
    arcadeAudio.click();
  }, []);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const timer = window.setInterval(() => {
      const s = stateRef.current;
      if (s.phase !== 'PLAYING') return;
      s.timeLeft -= 1;
      setTimeLeft(s.timeLeft);
      if (s.timeLeft <= 0) {
        endGame();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, endGame]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'PLAYING') return;
      if (e.key === 'r' || e.key === 'R') {
        reloadDarts();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reloadDarts]);

  const handleCanvasShoot = (clientX: number, clientY: number) => {
    const s = stateRef.current;
    const canvas = canvasRef.current;
    if (!canvas || s.phase !== 'PLAYING') return;

    if (s.darts <= 0) {
      arcadeAudio.error();
      s.feedbacks.push({
        x: s.aimX,
        y: s.aimY,
        text: 'EMPTY! Press R or Reload',
        color: '#F87171',
        life: 32,
      });
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    s.darts -= 1;
    s.shotsFired += 1;
    setDarts(s.darts);

    let hitIdx = -1;
    let bestDist = Infinity;
    for (let i = s.targets.length - 1; i >= 0; i--) {
      const t = s.targets[i];
      const d = Math.hypot(x - t.x, y - t.y);
      if (d <= t.radius && d < bestDist) {
        bestDist = d;
        hitIdx = i;
      }
    }

    if (hitIdx >= 0) {
      const target = s.targets[hitIdx];
      s.targets.splice(hitIdx, 1);

      if (target.kind === 'DECOY') {
        s.streak = 0;
        s.score = Math.max(0, s.score - 40);
        setStreak(0);
        setScore(s.score);
        s.feedbacks.push({ x, y, text: 'DECOY -40', color: '#EF4444', life: 36 });
        arcadeAudio.error();
      } else {
        s.shotsHit += 1;
        s.streak += 1;
        const centerHit = bestDist <= target.radius * 0.36;
        const mult = Math.min(4, 1 + Math.floor((s.streak - 1) / 3));
        const base = target.kind === 'GOLD' ? 80 : centerHit ? 60 : 30;
        const pts = base * mult;
        s.score += pts;
        setStreak(s.streak);
        setScore(s.score);
        s.feedbacks.push({
          x,
          y,
          text: centerHit ? `BULLSEYE +${pts}` : `+${pts}`,
          color: target.kind === 'GOLD' ? '#FDE047' : '#4ADE80',
          life: 36,
        });
        arcadeAudio.score();
      }
    } else {
      s.streak = 0;
      setStreak(0);
      s.feedbacks.push({ x, y, text: 'MISS', color: '#94A3B8', life: 24 });
      arcadeAudio.hit();
    }

    setAccuracy(s.shotsFired > 0 ? Math.round((s.shotsHit / s.shotsFired) * 100) : 100);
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

      if (s.phase === 'PLAYING') {
        s.spawnTimer -= 1;
        if (s.spawnTimer <= 0 && s.targets.length < 8) {
          spawnTarget(w);
          s.spawnTimer = 24 + Math.floor(Math.random() * 20);
        }

        s.targets.forEach((t) => {
          t.x += t.vx;
        });
        s.targets = s.targets.filter((t) => t.x > -70 && t.x < w + 70);

        s.feedbacks.forEach((f) => {
          f.y -= 0.9;
          f.life -= 1;
        });
        s.feedbacks = s.feedbacks.filter((f) => f.life > 0);
      }

      // Carnival gallery wall
      ctx.fillStyle = '#18181B';
      ctx.fillRect(0, 0, w, h);

      // Vertical wooden planks
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 2;
      for (let x = 0; x < w; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      // 3 Steel Tracks
      RAIL_Y.forEach((ry) => {
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, ry + 26, w, 10);
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(0, ry + 36, w, 6);
      });

      // Targets
      s.targets.forEach((t) => {
        // Post
        ctx.fillStyle = '#78350F';
        ctx.fillRect(t.x - 4, t.y, 8, 28);

        if (t.kind === 'DECOY') {
          ctx.fillStyle = '#1F2937';
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = '#EF4444';
          ctx.font = '700 22px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✕', t.x, t.y + 1);
        } else if (t.kind === 'GOLD') {
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#D97706';
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.radius * 0.65, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.radius * 0.3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.radius * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.radius * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.radius * 0.22, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Aim reticle
      if (s.phase === 'PLAYING') {
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(s.aimX, s.aimY, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(s.aimX - 22, s.aimY);
        ctx.lineTo(s.aimX - 8, s.aimY);
        ctx.moveTo(s.aimX + 8, s.aimY);
        ctx.lineTo(s.aimX + 22, s.aimY);
        ctx.moveTo(s.aimX, s.aimY - 22);
        ctx.lineTo(s.aimX, s.aimY - 8);
        ctx.moveTo(s.aimX, s.aimY + 8);
        ctx.lineTo(s.aimX, s.aimY + 22);
        ctx.stroke();
      }

      // Hit popups
      s.feedbacks.forEach((f) => {
        ctx.globalAlpha = Math.min(1, f.life / 18);
        ctx.fillStyle = f.color;
        ctx.font = '700 16px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
        ctx.globalAlpha = 1;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [spawnTarget]);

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
              <div className="text-xs text-slate-400">Time</div>
              <div className="font-mono text-xl font-bold text-amber-400">{timeLeft}s</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Streak</div>
              <div className="font-mono text-xl font-bold text-emerald-400">{streak}x</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Accuracy</div>
              <div className="font-mono text-xl font-bold text-slate-200">{accuracy}%</div>
            </div>
          </div>

          <button
            type="button"
            onClick={reloadDarts}
            disabled={phase !== 'PLAYING' || darts === MAX_DARTS}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 rounded-lg transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Reload ({darts}/{MAX_DARTS})</span>
          </button>
        </div>

        <div className="relative aspect-[720/400] w-full bg-[#18181B]">
          <canvas
            ref={canvasRef}
            width={720}
            height={400}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              stateRef.current.aimX = ((e.clientX - rect.left) / rect.width) * 720;
              stateRef.current.aimY = ((e.clientY - rect.top) / rect.height) * 400;
            }}
            onMouseDown={(e) => handleCanvasShoot(e.clientX, e.clientY)}
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) handleCanvasShoot(t.clientX, t.clientY);
            }}
            className="w-full h-full block cursor-crosshair"
          />

          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold text-white">Bullseye Target Blitz</h2>
                <p className="text-sm text-slate-300">
                  Shoot gliding bullseyes and small gold targets across three gallery rails. Avoid red ✕ decoys and press R (or click Reload) to refill your 6-dart quiver!
                </p>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-red-400 hover:bg-red-300 rounded-lg transition-colors"
                >
                  Start 60s Gallery
                </button>
              </div>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <div className="text-xs font-semibold text-amber-400">GALLERY COMPLETE</div>
                <h2 className="font-display text-3xl font-bold text-white tabular-nums">{score} pts</h2>
                <p className="text-sm text-slate-300">Final Accuracy: {accuracy}%</p>
                <div className="text-xs text-slate-400 tabular-nums">
                  Personal Best: <span className="font-mono text-white font-semibold">{bestScore} pts</span>
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
                >
                  Shoot Again
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <aside className="lg:col-span-4 bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-lg font-bold text-white">Target Values</h3>
        <ul className="space-y-2.5 text-sm text-slate-300">
          <li className="flex justify-between p-2.5 bg-[#0E1629] rounded-lg">
            <span>Bullseye Center</span>
            <span className="font-mono text-emerald-400">60 pts × streak</span>
          </li>
          <li className="flex justify-between p-2.5 bg-[#0E1629] rounded-lg">
            <span>Golden Speed Target</span>
            <span className="font-mono text-amber-400">80 pts × streak</span>
          </li>
          <li className="flex justify-between p-2.5 bg-[#0E1629] rounded-lg">
            <span>Red ✕ Decoy</span>
            <span className="font-mono text-red-400">-40 pts &amp; resets streak</span>
          </li>
        </ul>
      </aside>
    </div>
  );
};
