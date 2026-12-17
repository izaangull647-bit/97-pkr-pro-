import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameLifecycle } from '../types/arcade';
import { arcadeAudio } from '../utils/sound';

interface FishShootingGameProps {
  bestScore: number;
  onGameEnd: (score: number) => void;
}

interface ReefFish {
  id: number;
  name: string;
  x: number;
  y: number;
  vx: number;
  baseY: number;
  waveAmp: number;
  waveFreq: number;
  phaseOffset: number;
  radius: number;
  hp: number;
  maxHp: number;
  points: number;
  bodyColor: string;
  finColor: string;
  isSpreadPowerup?: boolean;
}

interface BubbleShot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

interface ScorePopup {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

const FISH_ARCHETYPES = [
  { name: 'Clownfish', radius: 18, hp: 1, points: 15, bodyColor: '#F97316', finColor: '#FFFFFF', speed: 2.3 },
  { name: 'Blue Tang', radius: 22, hp: 1, points: 25, bodyColor: '#2563EB', finColor: '#FACC15', speed: 2.6 },
  { name: 'Pufferfish', radius: 26, hp: 2, points: 45, bodyColor: '#FBBF24', finColor: '#FEF08A', speed: 1.7 },
  { name: 'Sea Turtle', radius: 32, hp: 3, points: 80, bodyColor: '#10B981', finColor: '#065F46', speed: 1.4 },
  { name: 'Manta Ray', radius: 38, hp: 4, points: 130, bodyColor: '#6366F1', finColor: '#A5B4FC', speed: 1.55 },
  { name: 'Golden Dragonfish', radius: 44, hp: 6, points: 260, bodyColor: '#F59E0B', finColor: '#FDE047', speed: 1.25 },
];

export const FishShootingGame: React.FC<FishShootingGameProps> = ({ bestScore, onGameEnd }) => {
  const [phase, setPhase] = useState<GameLifecycle>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(90);
  const [spreadSeconds, setSpreadSeconds] = useState(0);
  const [fishCaught, setFishCaught] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const stateRef = useRef({
    phase: 'TITLE_MENU' as GameLifecycle,
    score: 0,
    timeLeft: 90,
    fishCaught: 0,
    cannonAngle: -Math.PI / 2,
    spreadFrames: 0,
    fireCooldown: 0,
    nextId: 1,
    fishes: [] as ReefFish[],
    shots: [] as BubbleShot[],
    popups: [] as ScorePopup[],
    spawnTimer: 15,
  });

  const spawnFish = useCallback((w: number) => {
    const s = stateRef.current;
    const isClam = Math.random() < 0.08;
    const fromLeft = Math.random() > 0.5;
    const y = 60 + Math.random() * 240;

    if (isClam) {
      s.fishes.push({
        id: s.nextId++,
        name: 'Pearl Clam',
        x: fromLeft ? -40 : w + 40,
        y,
        baseY: y,
        vx: (fromLeft ? 1 : -1) * 1.35,
        waveAmp: 12,
        waveFreq: 0.03,
        phaseOffset: Math.random() * 6,
        radius: 26,
        hp: 2,
        maxHp: 2,
        points: 75,
        bodyColor: '#EC4899',
        finColor: '#FBCFE8',
        isSpreadPowerup: true,
      });
      return;
    }

    const roll = Math.random();
    const archIdx =
      roll < 0.34 ? 0 : roll < 0.58 ? 1 : roll < 0.76 ? 2 : roll < 0.89 ? 3 : roll < 0.96 ? 4 : 5;
    const arch = FISH_ARCHETYPES[archIdx];

    s.fishes.push({
      id: s.nextId++,
      name: arch.name,
      x: fromLeft ? -50 : w + 50,
      y,
      baseY: y,
      vx: (fromLeft ? 1 : -1) * (arch.speed * (0.85 + Math.random() * 0.35)),
      waveAmp: 10 + Math.random() * 14,
      waveFreq: 0.02 + Math.random() * 0.02,
      phaseOffset: Math.random() * Math.PI * 2,
      radius: arch.radius,
      hp: arch.hp,
      maxHp: arch.hp,
      points: arch.points,
      bodyColor: arch.bodyColor,
      finColor: arch.finColor,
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
    s.timeLeft = 90;
    s.fishCaught = 0;
    s.spreadFrames = 0;
    s.fireCooldown = 0;
    s.fishes = [];
    s.shots = [];
    s.popups = [];
    s.spawnTimer = 10;

    for (let i = 0; i < 7; i++) {
      spawnFish(760);
      s.fishes[i].x = 80 + Math.random() * 600;
    }

    setPhase('PLAYING');
    setScore(0);
    setTimeLeft(90);
    setSpreadSeconds(0);
    setFishCaught(0);
    arcadeAudio.click();
  }, [spawnFish]);

  const fireBubble = useCallback((angle: number) => {
    const s = stateRef.current;
    if (s.phase !== 'PLAYING' || s.fireCooldown > 0) return;

    const cannonX = 380;
    const cannonY = 408;
    const speed = 10.5;
    const angles = s.spreadFrames > 0 ? [angle - 0.18, angle, angle + 0.18] : [angle];

    angles.forEach((a) => {
      s.shots.push({
        x: cannonX + Math.cos(a) * 34,
        y: cannonY + Math.sin(a) * 34,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 9,
      });
    });

    s.fireCooldown = 9;
    arcadeAudio.shoot();
  }, []);

  const updateAimFromEvent = (clientX: number, clientY: number, fireNow: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (clientX - rect.left) * scaleX;
    const my = (clientY - rect.top) * scaleY;

    const dx = mx - 380;
    const dy = Math.min(-25, my - 408);
    const angle = Math.atan2(dy, dx);
    stateRef.current.cannonAngle = angle;

    if (fireNow) {
      fireBubble(angle);
    }
  };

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
      if (e.code === 'Space') {
        e.preventDefault();
        fireBubble(stateRef.current.cannonAngle);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fireBubble]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;

    const tick = () => {
      const s = stateRef.current;
      const w = canvas.width;
      const h = canvas.height;
      frame += 1;

      if (s.phase === 'PLAYING') {
        if (s.fireCooldown > 0) s.fireCooldown -= 1;
        if (s.spreadFrames > 0) {
          s.spreadFrames -= 1;
          if (frame % 15 === 0) setSpreadSeconds(Math.ceil(s.spreadFrames / 60));
        } else if (spreadSeconds > 0 && frame % 15 === 0) {
          setSpreadSeconds(0);
        }

        s.spawnTimer -= 1;
        if (s.spawnTimer <= 0 && s.fishes.length < 13) {
          spawnFish(w);
          s.spawnTimer = 28 + Math.floor(Math.random() * 24);
        }

        // Move fishes
        s.fishes.forEach((f) => {
          f.x += f.vx;
          f.y = f.baseY + Math.sin(frame * f.waveFreq + f.phaseOffset) * f.waveAmp;
        });
        s.fishes = s.fishes.filter((f) => f.x > -80 && f.x < w + 80);

        // Move shots & hit detection
        const remainingShots: BubbleShot[] = [];
        for (const shot of s.shots) {
          shot.x += shot.vx;
          shot.y += shot.vy;
          if (shot.x < -20 || shot.x > w + 20 || shot.y < -20) continue;

          let hitSomething = false;
          for (let i = s.fishes.length - 1; i >= 0; i--) {
            const f = s.fishes[i];
            const dist = Math.hypot(shot.x - f.x, shot.y - f.y);
            if (dist <= f.radius + shot.radius) {
              hitSomething = true;
              f.hp -= 1;
              if (f.hp <= 0) {
                s.score += f.points;
                s.fishCaught += 1;
                setScore(s.score);
                setFishCaught(s.fishCaught);
                if (f.isSpreadPowerup) {
                  s.spreadFrames = 480; // 8 seconds
                  setSpreadSeconds(8);
                  s.popups.push({
                    x: f.x,
                    y: f.y,
                    text: `SPREAD x3! +${f.points}`,
                    life: 48,
                    color: '#F472B6',
                  });
                  arcadeAudio.fanfare();
                } else {
                  s.popups.push({
                    x: f.x,
                    y: f.y,
                    text: `+${f.points}`,
                    life: 36,
                    color: '#FDE047',
                  });
                  arcadeAudio.score();
                }
                s.fishes.splice(i, 1);
              } else {
                arcadeAudio.hit();
              }
              break;
            }
          }

          if (!hitSomething) remainingShots.push(shot);
        }
        s.shots = remainingShots;

        s.popups.forEach((p) => {
          p.y -= 0.8;
          p.life -= 1;
        });
        s.popups = s.popups.filter((p) => p.life > 0);
      }

      // Draw Underwater Reef Gradient
      const ocean = ctx.createLinearGradient(0, 0, 0, h);
      ocean.addColorStop(0, '#083344');
      ocean.addColorStop(0.5, '#0F4C5C');
      ocean.addColorStop(1, '#042F2E');
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, w, h);

      // Sunbeams
      ctx.fillStyle = 'rgba(103, 232, 249, 0.06)';
      [150, 360, 580].forEach((bx) => {
        ctx.beginPath();
        ctx.moveTo(bx - 30, 0);
        ctx.lineTo(bx + 30, 0);
        ctx.lineTo(bx + 110, h);
        ctx.lineTo(bx - 70, h);
        ctx.closePath();
        ctx.fill();
      });

      // Seafloor coral silhouettes
      ctx.fillStyle = '#0B2E2B';
      ctx.fillRect(0, h - 26, w, 26);

      // Draw fishes
      s.fishes.forEach((f) => {
        ctx.save();
        ctx.translate(f.x, f.y);
        if (f.vx < 0) ctx.scale(-1, 1);

        if (f.isSpreadPowerup) {
          ctx.fillStyle = f.bodyColor;
          ctx.beginPath();
          ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Tail fin
          ctx.fillStyle = f.finColor;
          ctx.beginPath();
          ctx.moveTo(-f.radius * 0.85, 0);
          ctx.lineTo(-f.radius * 1.4, -f.radius * 0.55);
          ctx.lineTo(-f.radius * 1.4, f.radius * 0.55);
          ctx.closePath();
          ctx.fill();

          // Fish body
          ctx.fillStyle = f.bodyColor;
          ctx.beginPath();
          ctx.ellipse(0, 0, f.radius, f.radius * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();

          // Eye
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(f.radius * 0.45, -f.radius * 0.14, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(f.radius * 0.5, -f.radius * 0.14, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // HP bar for multi-hit fish
        if (f.maxHp > 1 && f.hp < f.maxHp) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
          ctx.fillRect(f.x - 18, f.y - f.radius - 10, 36, 5);
          ctx.fillStyle = '#4ADE80';
          ctx.fillRect(f.x - 18, f.y - f.radius - 10, (36 * f.hp) / f.maxHp, 5);
        }
      });

      // Energy Bubble Shots
      s.shots.forEach((shot) => {
        ctx.fillStyle = s.spreadFrames > 0 ? '#F472B6' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(shot.x, shot.y, shot.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // Brass Swivel Cannon
      ctx.save();
      ctx.translate(380, 408);
      ctx.rotate(s.cannonAngle);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(0, -11, 44, 22);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(36, -13, 8, 26);
      ctx.restore();

      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.arc(380, 414, 24, Math.PI, 0);
      ctx.fill();

      // Popups
      s.popups.forEach((p) => {
        ctx.globalAlpha = Math.min(1, p.life / 20);
        ctx.fillStyle = p.color;
        ctx.font = '700 17px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
        ctx.globalAlpha = 1;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [spawnFish, spreadSeconds]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-[#131C31] border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 bg-[#0E1629] tabular-nums">
          <div className="flex items-center gap-6">
            <div>
              <div className="text-xs text-slate-400">Points</div>
              <div className="font-mono text-xl font-bold text-white">{score}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Time</div>
              <div className="font-mono text-xl font-bold text-amber-400">{timeLeft}s</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Caught</div>
              <div className="font-mono text-xl font-bold text-cyan-400">{fishCaught}</div>
            </div>
            {spreadSeconds > 0 && (
              <div className="text-xs font-semibold text-pink-400">
                Spread x3 Active ({spreadSeconds}s)
              </div>
            )}
          </div>

          <div className="text-xs font-medium text-slate-300" dir="rtl">
            صرف تفریحی، بغیر شرط · Unlimited Free Shells
          </div>
        </div>

        <div className="relative aspect-[760/430] w-full bg-[#042F2E]">
          <canvas
            ref={canvasRef}
            width={760}
            height={430}
            onMouseMove={(e) => updateAimFromEvent(e.clientX, e.clientY, false)}
            onMouseDown={(e) => updateAimFromEvent(e.clientX, e.clientY, true)}
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) updateAimFromEvent(t.clientX, t.clientY, true);
            }}
            className="w-full h-full block cursor-crosshair"
          />

          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <div className="text-xs font-medium text-cyan-300" dir="rtl">
                  صرف تفریحی، بغیر شرط · Free Entertainment Only
                </div>
                <h2 className="font-display text-2xl font-bold text-white">Coral Cannon Arcade</h2>
                <p className="text-sm text-slate-300">
                  Aim your bubble cannon and tap to catch swimming reef fish. Unlimited free bubble shells — zero betting, pure arcade fun!
                </p>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors"
                >
                  Start Reef Hunt (90s)
                </button>
              </div>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <div className="text-xs font-semibold text-cyan-400">TIME UP</div>
                <h2 className="font-display text-3xl font-bold text-white tabular-nums">{score} pts</h2>
                <p className="text-sm text-slate-300">
                  You caught {fishCaught} ocean creatures!
                </p>
                <div className="text-xs text-slate-400 tabular-nums">
                  Personal Best: <span className="font-mono text-white font-semibold">{bestScore} pts</span>
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
                >
                  Play Again
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <aside className="lg:col-span-4 bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="font-display text-lg font-bold text-white">Reef Point Guide</h3>
          <p className="text-xs text-slate-400 mt-0.5">Purely for fun · No wagering</p>
        </div>

        <ul className="space-y-2.5 text-sm">
          {FISH_ARCHETYPES.map((fish) => (
            <li
              key={fish.name}
              className="flex items-center justify-between p-2.5 bg-[#0E1629] border border-slate-800/80 rounded-lg"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: fish.bodyColor }}
                />
                <span className="text-slate-200 font-medium">{fish.name}</span>
              </div>
              <span className="font-mono text-xs text-amber-400 tabular-nums">
                {fish.points} pts · {fish.hp} HP
              </span>
            </li>
          ))}
          <li className="flex items-center justify-between p-2.5 bg-[#0E1629] border border-slate-800/80 rounded-lg">
            <div className="flex items-center gap-2.5">
              <span className="w-3.5 h-3.5 rounded-full bg-pink-500 shrink-0" />
              <span className="text-slate-200 font-medium">Pearl Clam</span>
            </div>
            <span className="font-mono text-xs text-pink-400 tabular-nums">Spread x3</span>
          </li>
        </ul>
      </aside>
    </div>
  );
};
