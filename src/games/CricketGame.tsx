import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameLifecycle } from '../types/arcade';
import { arcadeAudio } from '../utils/sound';

interface CricketGameProps {
  bestScore: number;
  onGameEnd: (score: number) => void;
}

type ShotType = 'DRIVE' | 'PULL' | 'LOFT';
type DeliveryType = 'Fast Yorker' | 'Off-Spin' | 'Bouncer' | 'Outswinger';

interface BallEvent {
  ballNo: number;
  delivery: DeliveryType;
  label: string;
  runs: number;
  isWicket: boolean;
}

const TARGET_RUNS = 36;
const TOTAL_BALLS = 12;
const MAX_WICKETS = 3;

export const CricketGame: React.FC<CricketGameProps> = ({ bestScore, onGameEnd }) => {
  const [phase, setPhase] = useState<GameLifecycle>('TITLE_MENU');
  const [runs, setRuns] = useState(0);
  const [wickets, setWickets] = useState(0);
  const [ballsBowled, setBallsBowled] = useState(0);
  const [shotType, setShotType] = useState<ShotType>('DRIVE');
  const [statusBanner, setStatusBanner] = useState('Get ready at the crease!');
  const [history, setHistory] = useState<BallEvent[]>([]);
  const [canSwing, setCanSwing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const stateRef = useRef({
    phase: 'TITLE_MENU' as GameLifecycle,
    runs: 0,
    wickets: 0,
    ballsBowled: 0,
    shotType: 'DRIVE' as ShotType,
    ballProgress: 0, // 0 bowler release -> 1 wicket line
    ballSpeed: 0.014,
    delivery: 'Fast Yorker' as DeliveryType,
    ballState: 'IDLE' as 'IDLE' | 'BOWLING' | 'HIT' | 'RESOLVED',
    batSwingTimer: 0,
    hitResultVx: 0,
    hitResultVy: 0,
    hitBallX: 0,
    hitBallY: 0,
    sparkTimer: 0,
    curveOffset: 0,
  });

  useEffect(() => {
    stateRef.current.shotType = shotType;
  }, [shotType]);

  const cleanupTimers = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
  }, []);

  useEffect(() => cleanupTimers, [cleanupTimers]);

  const finishMatch = useCallback(
    (finalRuns: number, finalWickets: number, finalBalls: number) => {
      stateRef.current.phase = 'GAME_OVER';
      setPhase('GAME_OVER');
      setCanSwing(false);

      const won = finalRuns >= TARGET_RUNS;
      const bonus = won ? (TOTAL_BALLS - finalBalls) * 4 + (MAX_WICKETS - finalWickets) * 5 : 0;
      const totalScore = finalRuns + bonus;

      if (won) {
        arcadeAudio.fanfare();
        setStatusBanner(`Target chased! +${bonus} victory bonus points.`);
      } else {
        arcadeAudio.error();
        setStatusBanner(`Innings ended at ${finalRuns}/${finalWickets}.`);
      }
      onGameEnd(totalScore);
    },
    [onGameEnd]
  );

  const bowlNextDelivery = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'PLAYING') return;

    const deliveries: { name: DeliveryType; speed: number; curve: number }[] = [
      { name: 'Fast Yorker', speed: 0.0185, curve: 0 },
      { name: 'Off-Spin', speed: 0.0125, curve: 26 },
      { name: 'Bouncer', speed: 0.0165, curve: -10 },
      { name: 'Outswinger', speed: 0.0155, curve: -24 },
    ];
    const picked = deliveries[Math.floor(Math.random() * deliveries.length)];

    s.delivery = picked.name;
    s.ballSpeed = picked.speed;
    s.curveOffset = picked.curve;
    s.ballProgress = 0;
    s.ballState = 'BOWLING';
    s.batSwingTimer = 0;
    s.sparkTimer = 0;
    setCanSwing(true);
    setStatusBanner(`Incoming: ${picked.name} — time your swing!`);
  }, []);

  const recordOutcome = useCallback(
    (label: string, ballRuns: number, isWicket: boolean) => {
      const s = stateRef.current;
      s.ballState = 'RESOLVED';
      setCanSwing(false);

      const nextBalls = s.ballsBowled + 1;
      const nextRuns = s.runs + ballRuns;
      const nextWickets = s.wickets + (isWicket ? 1 : 0);

      s.ballsBowled = nextBalls;
      s.runs = nextRuns;
      s.wickets = nextWickets;

      setBallsBowled(nextBalls);
      setRuns(nextRuns);
      setWickets(nextWickets);
      setStatusBanner(label);

      setHistory((prev) => [
        { ballNo: nextBalls, delivery: s.delivery, label, runs: ballRuns, isWicket },
        ...prev.slice(0, 11),
      ]);

      if (nextRuns >= TARGET_RUNS || nextWickets >= MAX_WICKETS || nextBalls >= TOTAL_BALLS) {
        timeoutRef.current = window.setTimeout(() => {
          finishMatch(nextRuns, nextWickets, nextBalls);
        }, 900);
      } else {
        timeoutRef.current = window.setTimeout(() => {
          bowlNextDelivery();
        }, 1050);
      }
    },
    [bowlNextDelivery, finishMatch]
  );

  const handleSwing = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'PLAYING' || s.ballState !== 'BOWLING') return;

    s.batSwingTimer = 14;
    const timingDelta = Math.abs(s.ballProgress - 0.86);

    // Evaluate shot timing
    let outcomeRuns = 0;
    let isWicket = false;
    let label = 'Dot ball';

    if (timingDelta <= 0.065) {
      // Sweet spot!
      if (s.shotType === 'LOFT') {
        outcomeRuns = 6;
        label = 'MAXIMUM SIX! Clean over mid-wicket!';
      } else if (s.shotType === 'PULL') {
        outcomeRuns = 4;
        label = 'CRACKING FOUR! Raced to the rope!';
      } else {
        outcomeRuns = 4;
        label = 'CLASSY COVER DRIVE! Four runs!';
      }
      arcadeAudio.score();
      s.sparkTimer = 18;
    } else if (timingDelta <= 0.145) {
      // Good contact
      if (s.shotType === 'LOFT') {
        if (Math.random() < 0.28) {
          isWicket = true;
          label = 'CAUGHT AT LONG-ON! Mistimed the loft.';
          arcadeAudio.error();
        } else {
          outcomeRuns = 2;
          label = 'Driven into the deep — 2 runs!';
          arcadeAudio.hit();
        }
      } else if (s.shotType === 'PULL') {
        outcomeRuns = 2;
        label = 'Pulled into the gap — 2 runs.';
        arcadeAudio.hit();
      } else {
        outcomeRuns = 1;
        label = 'Quick single pushed to mid-off.';
        arcadeAudio.hit();
      }
    } else if (timingDelta <= 0.23) {
      // Early/late edge
      if (s.shotType === 'LOFT' && Math.random() < 0.55) {
        isWicket = true;
        label = 'BOWLED! Swung way too early on the loft!';
        arcadeAudio.error();
      } else {
        outcomeRuns = 0;
        label = 'Beaten outside off — dot ball.';
        arcadeAudio.click();
      }
    } else {
      // Completely missed timing
      if (Math.random() < 0.45) {
        isWicket = true;
        label = 'CLEAN BOWLED! Missed the line completely!';
        arcadeAudio.error();
      } else {
        outcomeRuns = 0;
        label = 'Swung and missed — dot ball.';
        arcadeAudio.click();
      }
    }

    s.ballState = 'HIT';
    s.hitBallX = 360;
    s.hitBallY = 315;
    if (isWicket) {
      s.hitResultVx = 0;
      s.hitResultVy = 5;
    } else if (outcomeRuns >= 4) {
      s.hitResultVx = (s.shotType === 'PULL' ? -1 : 1) * 9.5;
      s.hitResultVy = -9;
    } else if (outcomeRuns >= 1) {
      s.hitResultVx = (Math.random() > 0.5 ? 1 : -1) * 6;
      s.hitResultVy = -5.5;
    } else {
      s.hitResultVx = 2;
      s.hitResultVy = 3;
    }

    recordOutcome(label, outcomeRuns, isWicket);
  }, [recordOutcome]);

  const startGame = useCallback(() => {
    cleanupTimers();
    const s = stateRef.current;
    s.phase = 'PLAYING';
    s.runs = 0;
    s.wickets = 0;
    s.ballsBowled = 0;
    s.ballState = 'IDLE';
    s.ballProgress = 0;
    setPhase('PLAYING');
    setRuns(0);
    setWickets(0);
    setBallsBowled(0);
    setHistory([]);
    setStatusBanner('Bowler running in...');
    arcadeAudio.click();

    timeoutRef.current = window.setTimeout(() => {
      bowlNextDelivery();
    }, 650);
  }, [bowlNextDelivery, cleanupTimers]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'PLAYING') return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleSwing();
      } else if (e.key === '1') {
        setShotType('DRIVE');
      } else if (e.key === '2') {
        setShotType('PULL');
      } else if (e.key === '3') {
        setShotType('LOFT');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSwing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const s = stateRef.current;
      const w = canvas.width;
      const h = canvas.height;

      // Advance ball when bowling
      if (s.phase === 'PLAYING' && s.ballState === 'BOWLING') {
        s.ballProgress += s.ballSpeed;
        if (s.ballProgress >= 1.03) {
          // Player never swung -> bowled/dot
          const isOut = s.delivery === 'Fast Yorker' || Math.random() < 0.45;
          if (isOut) {
            arcadeAudio.error();
            recordOutcome('CLEAN BOWLED! Left a straight one!', 0, true);
          } else {
            arcadeAudio.click();
            recordOutcome('Through to the keeper — dot ball.', 0, false);
          }
        }
      }

      if (s.batSwingTimer > 0) s.batSwingTimer -= 1;
      if (s.sparkTimer > 0) s.sparkTimer -= 1;

      if (s.ballState === 'HIT' || s.ballState === 'RESOLVED') {
        s.hitBallX += s.hitResultVx;
        s.hitBallY += s.hitResultVy;
      }

      // Draw stadium sky & outfield
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#0F172A');
      skyGrad.addColorStop(0.32, '#1E293B');
      skyGrad.addColorStop(0.33, '#14532D');
      skyGrad.addColorStop(1, '#166534');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Stadium floodlights
      [110, w - 110].forEach((lx) => {
        ctx.fillStyle = '#334155';
        ctx.fillRect(lx - 4, 24, 8, 95);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(lx - 26, 16, 52, 16);
        const glow = ctx.createRadialGradient(lx, 24, 5, lx, 24, 95);
        glow.addColorStop(0, 'rgba(254, 240, 138, 0.35)');
        glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, 24, 95, 0, Math.PI * 2);
        ctx.fill();
      });

      // Pitch trapezoid
      ctx.fillStyle = '#D6B67D';
      ctx.beginPath();
      ctx.moveTo(w / 2 - 42, 135);
      ctx.lineTo(w / 2 + 42, 135);
      ctx.lineTo(w / 2 + 108, h);
      ctx.lineTo(w / 2 - 108, h);
      ctx.closePath();
      ctx.fill();

      // Crease markings
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 90, 326);
      ctx.lineTo(w / 2 + 90, 326);
      ctx.stroke();

      // Bowler end stumps
      ctx.fillStyle = '#FDE68A';
      [-8, 0, 8].forEach((dx) => {
        ctx.fillRect(w / 2 + dx - 1.5, 114, 3, 24);
      });

      // Striker end stumps
      ctx.fillStyle = '#FEF3C7';
      [-14, 0, 14].forEach((dx) => {
        ctx.fillRect(w / 2 + dx - 2.5, 342, 5, 42);
      });
      ctx.fillRect(w / 2 - 15, 340, 30, 3);

      // Timing sweet-spot ring at striker crease
      const ringPulse = s.ballState === 'BOWLING' ? Math.max(0.25, 1 - Math.abs(s.ballProgress - 0.86) * 4) : 0.25;
      ctx.strokeStyle = s.ballProgress > 0.78 && s.ballProgress < 0.94 ? '#4ADE80' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = s.ballProgress > 0.78 && s.ballProgress < 0.94 ? 3.5 : 2;
      ctx.beginPath();
      ctx.ellipse(w / 2, 320, 32 + ringPulse * 4, 14, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Batsman silhouette & bat
      ctx.save();
      ctx.translate(w / 2 - 42, 326);
      // Body
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-10, -44, 20, 36);
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.arc(0, -52, 10, 0, Math.PI * 2);
      ctx.fill();
      // Bat swing
      const batAngle = s.batSwingTimer > 0 ? -1.1 : 0.35;
      ctx.translate(8, -22);
      ctx.rotate(batAngle);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, 0, 10, 42);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(2.5, -14, 5, 14);
      ctx.restore();

      // Active ball
      if (s.ballState === 'BOWLING') {
        const p = Math.min(1, s.ballProgress);
        const startY = 128;
        const endY = 324;
        const y = startY + (endY - startY) * p;
        // Bounce arc
        const bounce = p < 0.65 ? Math.sin((p / 0.65) * Math.PI) * 28 : Math.sin(((p - 0.65) / 0.35) * Math.PI) * 16;
        const curveX = Math.sin(p * Math.PI) * s.curveOffset;
        const x = w / 2 + curveX;
        const radius = 5 + p * 6;

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(x, y + 6, radius * 0.9, radius * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Leather ball
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(x, y - bounce, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y - bounce, radius * 0.65, 0.2, Math.PI - 0.2);
        ctx.stroke();
      } else if (s.ballState === 'HIT' || s.ballState === 'RESOLVED') {
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(s.hitBallX, s.hitBallY, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hit spark burst
      if (s.sparkTimer > 0) {
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4;
          const r1 = 12;
          const r2 = 28 + (18 - s.sparkTimer);
          ctx.beginPath();
          ctx.moveTo(w / 2 + Math.cos(ang) * r1, 316 + Math.sin(ang) * r1);
          ctx.lineTo(w / 2 + Math.cos(ang) * r2, 316 + Math.sin(ang) * r2);
          ctx.stroke();
        }
      }

      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [recordOutcome]);

  const ballsLeft = TOTAL_BALLS - ballsBowled;
  const runsNeeded = Math.max(0, TARGET_RUNS - runs);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-[#131C31] border border-slate-800 rounded-2xl overflow-hidden">
        {/* Top Score Strip */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 bg-[#0E1629]">
          <div className="flex items-center gap-5 tabular-nums">
            <div>
              <div className="text-xs text-slate-400">Score</div>
              <div className="font-mono text-xl font-bold text-white">
                {runs}/{wickets}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Target</div>
              <div className="font-mono text-xl font-bold text-emerald-400">
                {runsNeeded === 0 ? 'WON' : `${runsNeeded} off ${ballsLeft}`}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Overs</div>
              <div className="font-mono text-xl font-bold text-slate-200">
                {Math.floor(ballsBowled / 6)}.{ballsBowled % 6} / 2.0
              </div>
            </div>
          </div>

          <div className="text-xs font-medium text-amber-300 truncate max-w-xs">{statusBanner}</div>
        </div>

        {/* Pitch Canvas */}
        <div className="relative aspect-[16/9] w-full bg-[#0B1120]">
          <canvas ref={canvasRef} width={720} height={405} className="w-full h-full block" />

          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold text-white">Super Over Cricket</h2>
                <p className="text-sm text-slate-300">
                  Chase {TARGET_RUNS} runs in {TOTAL_BALLS} balls with {MAX_WICKETS} wickets in hand. Watch the delivery type and press Swing right as the ball enters the green timing ring.
                </p>
                <div className="text-xs text-slate-400">
                  Space / Click Swing to bat · Keys 1–3 change shot loft
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors"
                >
                  Start Match
                </button>
              </div>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-[#0B1120]/85 backdrop-blur-sm flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#131C31] border border-slate-700 rounded-xl p-6 text-center space-y-4">
                <div className="text-xs font-semibold text-amber-400">
                  {runs >= TARGET_RUNS ? 'VICTORY' : 'INNINGS COMPLETE'}
                </div>
                <h2 className="font-display text-2xl font-bold text-white">
                  {runs}/{wickets} in {Math.floor(ballsBowled / 6)}.{ballsBowled % 6} Overs
                </h2>
                <p className="text-sm text-slate-300">{statusBanner}</p>
                <div className="text-xs text-slate-400 tabular-nums">
                  Personal Best: <span className="font-mono text-white font-semibold">{bestScore} runs</span>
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

        {/* Shot & Swing Controls */}
        <div className="p-4 bg-[#0E1629] border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {(['DRIVE', 'PULL', 'LOFT'] as ShotType[]).map((shot, idx) => (
              <button
                key={shot}
                type="button"
                onClick={() => setShotType(shot)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  shotType === shot
                    ? 'bg-slate-100 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {idx + 1}. {shot === 'DRIVE' ? 'Safe Drive' : shot === 'PULL' ? 'Power Pull' : 'Loft for 6'}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!canSwing}
            onClick={handleSwing}
            className={`px-7 py-2.5 text-sm font-bold rounded-lg transition-colors whitespace-nowrap ${
              canSwing
                ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            Swing Bat (Space)
          </button>
        </div>
      </div>

      {/* Ball-by-Ball Commentary */}
      <aside className="lg:col-span-4 bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="font-display text-lg font-bold text-white">Over Commentary</h3>
          <p className="text-xs text-slate-400 mt-0.5">Live ball-by-ball log</p>
        </div>

        {history.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-xl">
            Deliveries will appear here once play begins.
          </div>
        ) : (
          <ul className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {history.map((item) => (
              <li
                key={item.ballNo}
                className="flex items-start justify-between gap-3 p-3 bg-[#0E1629] border border-slate-800/80 rounded-lg text-xs"
              >
                <div>
                  <div className="font-medium text-slate-200">
                    Ball {item.ballNo} <span aria-hidden="true">·</span> {item.delivery}
                  </div>
                  <div className="text-slate-400 mt-0.5">{item.label}</div>
                </div>
                <span
                  className={`font-mono font-bold tabular-nums shrink-0 ${
                    item.isWicket
                      ? 'text-red-400'
                      : item.runs >= 4
                      ? 'text-emerald-400'
                      : 'text-slate-300'
                  }`}
                >
                  {item.isWicket ? 'OUT' : `${item.runs}r`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
};
