import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame } from 'lucide-react';
import { GameLifecycle } from '../types/arcade';
import { arcadeAudio } from '../utils/sound';

interface CarRacingGameProps {
  bestScore: number;
  onGameEnd: (score: number) => void;
}

interface TrafficCar {
  id: number;
  lane: number;
  y: number;
  speed: number;
  color: string;
  passedNearMiss: boolean;
}

interface PickupItem {
  id: number;
  lane: number;
  y: number;
  kind: 'STAR' | 'NITRO';
}

const LANE_CENTERS = [150, 250, 350, 450];

export const CarRacingGame: React.FC<CarRacingGameProps> = ({ bestScore, onGameEnd }) => {
  const [phase, setPhase] = useState<GameLifecycle>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [shields, setShields] = useState(3);
  const [nitroCharge, setNitroCharge] = useState(100);
  const [speedKmh, setSpeedKmh] = useState(120);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const stateRef = useRef({
    phase: 'TITLE_MENU' as GameLifecycle,
    playerLane: 1,
    playerX: LANE_CENTERS[1],
    score: 0,
    shields: 3,
    nitroCharge: 100,
    nitroActive: false,
    speed: 6.2,
    roadOffset: 0,
    invulnFrames: 0,
    spawnTimer: 0,
    pickupTimer: 0,
    nextId: 1,
    traffic: [] as TrafficCar[],
    pickups: [] as PickupItem[],
    bannerText: '',
    bannerFrames: 0,
  });

  const endRun = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'GAME_OVER';
    setPhase('GAME_OVER');
    arcadeAudio.error();
    onGameEnd(Math.floor(s.score));
  }, [onGameEnd]);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.playerLane = 1;
    s.playerX = LANE_CENTERS[1];
    s.score = 0;
    s.shields = 3;
    s.nitroCharge = 100;
    s.nitroActive = false;
    s.speed = 6.2;
    s.roadOffset = 0;
    s.invulnFrames = 0;
    s.spawnTimer = 20;
    s.pickupTimer = 60;
    s.traffic = [];
    s.pickups = [];
    s.bannerText = '';
    s.bannerFrames = 0;

    setPhase('PLAYING');
    setScore(0);
    setShields(3);
    setNitroCharge(100);
    setSpeedKmh(130);
    arcadeAudio.click();
  }, []);

  const steer = useCallback((dir: -1 | 1) => {
    const s = stateRef.current;
    if (s.phase !== 'PLAYING') return;
    const nextLane = Math.max(0, Math.min(3, s.playerLane + dir));
    if (nextLane !== s.playerLane) {
      s.playerLane = nextLane;
      arcadeAudio.click();
    }
  }, []);

  const triggerNitro = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'PLAYING') return;
    if (s.nitroCharge >= 25 && !s.nitroActive) {
      s.nitroActive = true;
      arcadeAudio.splash();
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'PLAYING') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        steer(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        steer(1);
      } else if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        triggerNitro();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [steer, triggerNitro]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameCounter = 0;

    const tick = () => {
      const s = stateRef.current;
      const w = canvas.width;
      const h = canvas.height;
      frameCounter += 1;

      if (s.phase === 'PLAYING') {
        // Smooth steering interpolation
        const targetX = LANE_CENTERS[s.playerLane];
        s.playerX += (targetX - s.playerX) * 0.24;

        if (s.nitroActive) {
          s.nitroCharge = Math.max(0, s.nitroCharge - 0.85);
          if (s.nitroCharge <= 0) {
            s.nitroActive = false;
          }
        } else {
          s.nitroCharge = Math.min(100, s.nitroCharge + 0.12);
        }

        const effectiveSpeed = s.speed * (s.nitroActive ? 1.55 : 1);
        s.roadOffset = (s.roadOffset + effectiveSpeed * 2.1) % 64;
        s.speed = Math.min(12.5, s.speed + 0.0014);
        s.score += effectiveSpeed * 0.22;

        if (s.invulnFrames > 0) s.invulnFrames -= 1;
        if (s.bannerFrames > 0) s.bannerFrames -= 1;

        // Spawn traffic safely (never block all 4 lanes at once)
        s.spawnTimer -= 1;
        if (s.spawnTimer <= 0) {
          const lane = Math.floor(Math.random() * 4);
          const tooClose = s.traffic.some((c) => c.lane === lane && c.y < 90);
          const colors = ['#3B82F6', '#10B981', '#A855F7', '#F97316', '#E2E8F0'];
          if (!tooClose) {
            s.traffic.push({
              id: s.nextId++,
              lane,
              y: -85,
              speed: 2.2 + Math.random() * 2.4,
              color: colors[Math.floor(Math.random() * colors.length)],
              passedNearMiss: false,
            });
          }
          s.spawnTimer = Math.max(20, Math.round(52 - s.speed * 2.2));
        }

        // Spawn stars / nitro cells
        s.pickupTimer -= 1;
        if (s.pickupTimer <= 0) {
          const lane = Math.floor(Math.random() * 4);
          s.pickups.push({
            id: s.nextId++,
            lane,
            y: -40,
            kind: Math.random() < 0.28 ? 'NITRO' : 'STAR',
          });
          s.pickupTimer = 75 + Math.floor(Math.random() * 45);
        }

        const playerY = h - 92;

        // Update traffic & check collisions
        const survivingTraffic: TrafficCar[] = [];
        for (const car of s.traffic) {
          car.y += effectiveSpeed - car.speed * 0.55;
          const cx = LANE_CENTERS[car.lane];
          const dx = Math.abs(cx - s.playerX);
          const dy = Math.abs(car.y - playerY);

          if (dx < 36 && dy < 64 && s.invulnFrames === 0) {
            s.shields -= 1;
            s.invulnFrames = 65;
            s.nitroActive = false;
            setShields(s.shields);
            arcadeAudio.hit();
            s.bannerText = s.shields > 0 ? 'COLLISION! Shield -1' : 'CRASH!';
            s.bannerFrames = 45;
            if (s.shields <= 0) {
              endRun();
              break;
            }
            continue;
          }

          if (!car.passedNearMiss && car.y > playerY + 42 && dx < 95) {
            car.passedNearMiss = true;
            s.score += 35;
            s.bannerText = 'NEAR MISS +35';
            s.bannerFrames = 28;
          }

          if (car.y < h + 100) {
            survivingTraffic.push(car);
          }
        }
        s.traffic = survivingTraffic;

        // Update pickups
        const survivingPickups: PickupItem[] = [];
        for (const item of s.pickups) {
          item.y += effectiveSpeed * 0.88;
          const ix = LANE_CENTERS[item.lane];
          if (Math.abs(ix - s.playerX) < 34 && Math.abs(item.y - playerY) < 48) {
            if (item.kind === 'STAR') {
              s.score += 50;
              s.bannerText = 'STAR +50';
              s.bannerFrames = 24;
              arcadeAudio.score();
            } else {
              s.nitroCharge = Math.min(100, s.nitroCharge + 40);
              s.bannerText = 'NITRO +40%';
              s.bannerFrames = 24;
              arcadeAudio.splash();
            }
            continue;
          }
          if (item.y < h + 50) survivingPickups.push(item);
        }
        s.pickups = survivingPickups;

        if (frameCounter % 5 === 0) {
          setScore(Math.floor(s.score));
          setNitroCharge(Math.round(s.nitroCharge));
          setSpeedKmh(Math.round(effectiveSpeed * 22));
        }
      }

      // Draw track background
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, w, h);

      // Grass shoulders
      ctx.fillStyle = '#064E3B';
      ctx.fillRect(0, 0, 86, h);
      ctx.fillRect(w - 86, 0, 86, h);

      // Asphalt surface
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(96, 0, w - 192, h);

      // Red & white rumble curbs
      for (let y = -64 + (s.roadOffset % 64); y < h; y += 32) {
        const isRed = Math.floor((y - s.roadOffset) / 32) % 2 === 0;
        ctx.fillStyle = isRed ? '#DC2626' : '#F8FAFC';
        ctx.fillRect(86, y, 10, 32);
        ctx.fillRect(w - 96, y, 10, 32);
      }

      // Dashed lane dividers
      ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
      [200, 300, 400].forEach((lx) => {
        for (let y = -64 + s.roadOffset; y < h; y += 64) {
          ctx.fillRect(lx - 2, y, 4, 34);
        }
      });

      // Pickups
      s.pickups.forEach((p) => {
        const px = LANE_CENTERS[p.lane];
        ctx.save();
        ctx.translate(px, p.y);
        if (p.kind === 'STAR') {
          ctx.fillStyle = '#FBBF24';
          ctx.beginPath();
          ctx.arc(0, 0, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#06B6D4';
          ctx.fillRect(-10, -14, 20, 28);
          ctx.fillStyle = '#CFFAFE';
          ctx.fillRect(-6, -8, 12, 16);
        }
        ctx.restore();
      });

      // Traffic cars
      s.traffic.forEach((car) => {
        const cx = LANE_CENTERS[car.lane];
        ctx.save();
        ctx.translate(cx, car.y);
        ctx.fillStyle = car.color;
        ctx.beginPath();
        ctx.roundRect(-22, -38, 44, 76, 10);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-16, -20, 32, 24);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-18, -38, 9, 5);
        ctx.fillRect(9, -38, 9, 5);
        ctx.restore();
      });

      // Player racer car
      const py = h - 92;
      if (s.invulnFrames === 0 || Math.floor(s.invulnFrames / 4) % 2 === 0) {
        ctx.save();
        ctx.translate(s.playerX, py);
        // Headlight beams
        const beam = ctx.createLinearGradient(0, -40, 0, -150);
        beam.addColorStop(0, 'rgba(254, 240, 138, 0.3)');
        beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-18, -38);
        ctx.lineTo(-42, -150);
        ctx.lineTo(42, -150);
        ctx.lineTo(18, -38);
        ctx.closePath();
        ctx.fill();

        // Car body
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.roundRect(-23, -40, 46, 80, 11);
        ctx.fill();
        // Racing stripe
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(-4, -38, 8, 76);
        // Windshield
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-16, -18, 32, 22);
        // Nitro exhaust flame
        if (s.nitroActive) {
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(-10, 40);
          ctx.lineTo(0, 62 + Math.random() * 14);
          ctx.lineTo(10, 40);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Floating banner
      if (s.bannerFrames > 0 && s.bannerText) {
        ctx.fillStyle = '#FDE047';
        ctx.font = '700 18px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(s.bannerText, w / 2, 56);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [endRun]);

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
              <div className="text-xs text-slate-400">Speed</div>
              <div className="font-mono text-xl font-bold text-amber-400">{speedKmh} km/h</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Shields</div>
              <div className="font-mono text-xl font-bold text-emerald-400">{shields}/3</div>
            </div>
          </div>

          <div className="w-40">
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>Nitro</span>
              <span className="font-mono">{nitroCharge}%</span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-100"
                style={{ width: `${nitroCharge}%` }}
              />
            </div>
          </div>
        </div>

        <div className="relative flex justify-center bg-[#090E1A]">
          <canvas
            ref={canvasRef}
            width={600}
            height={440}
            className="w-full max-w-[600px] aspect-[600/440] block"
          />

          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold text-white">Turbo Lane Racer</h2>
                <p className="text-sm text-slate-300">
                  Weave across four night highway lanes, collect gold stars and nitro cells, and rack up near-miss points without losing your 3 shields.
                </p>
                <div className="text-xs text-slate-400">
                  Steer: A / D or Arrow Keys · Nitro: Space / Up Arrow
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
                >
                  Start Race
                </button>
              </div>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <div className="text-xs font-semibold text-red-400">RACE FINISHED</div>
                <h2 className="font-display text-3xl font-bold text-white tabular-nums">
                  {score} pts
                </h2>
                <div className="text-xs text-slate-400 tabular-nums">
                  Best Record: <span className="font-mono text-white font-semibold">{bestScore} pts</span>
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
                >
                  Race Again
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Touch & On-screen Controls */}
        <div className="p-4 bg-[#0E1629] border-t border-slate-800 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => steer(-1)}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Left</span>
          </button>
          <button
            type="button"
            onClick={triggerNitro}
            disabled={nitroCharge < 25}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 rounded-lg transition-colors"
          >
            <Flame className="w-4 h-4" />
            <span>Nitro Boost</span>
          </button>
          <button
            type="button"
            onClick={() => steer(1)}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <span>Right</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <aside className="lg:col-span-4 bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-lg font-bold text-white">Driver Briefing</h3>
        <ul className="space-y-3 text-sm text-slate-300">
          <li>Pass close behind traffic cars for a +35 Near Miss bonus.</li>
          <li>Gold orbs award +50 points immediately.</li>
          <li>Cyan canisters refill +40% of your Nitro tank.</li>
          <li>You have 3 collision shields per run.</li>
        </ul>
      </aside>
    </div>
  );
};
