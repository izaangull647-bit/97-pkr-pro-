import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import { GameLifecycle } from '../types/arcade';
import { arcadeAudio } from '../utils/sound';

interface QuizGameProps {
  bestScore: number;
  onGameEnd: (score: number) => void;
}

type QuizTopic = 'Mixed' | 'Science' | 'Sports' | 'Geography' | 'Logic & Tech';

interface QuizQuestion {
  topic: Exclude<QuizTopic, 'Mixed'>;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  fact: string;
}

const QUESTION_BANK: QuizQuestion[] = [
  {
    topic: 'Science',
    prompt: 'Which planet in our solar system has the highest surface temperature due to a dense greenhouse atmosphere?',
    options: ['Mercury', 'Venus', 'Mars', 'Jupiter'],
    correctIndex: 1,
    fact: 'Venus averages around 465°C, making it hotter than Mercury despite being farther from the Sun.',
  },
  {
    topic: 'Science',
    prompt: 'What gas makes up roughly 78% of Earth’s atmosphere?',
    options: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Argon'],
    correctIndex: 2,
    fact: 'Earth’s air is ~78% nitrogen, ~21% oxygen, and ~1% trace gases.',
  },
  {
    topic: 'Science',
    prompt: 'Which part of the human eye controls the amount of light entering the pupil?',
    options: ['Retina', 'Iris', 'Cornea', 'Optic Nerve'],
    correctIndex: 1,
    fact: 'The colored iris expands or contracts the pupil in response to brightness.',
  },
  {
    topic: 'Science',
    prompt: 'What is the chemical symbol for Tungsten?',
    options: ['Tu', 'Tg', 'W', 'Tn'],
    correctIndex: 2,
    fact: 'W comes from Wolfram, the historical German name for tungsten ore.',
  },
  {
    topic: 'Science',
    prompt: 'Approximately how long does light from the Sun take to reach Earth?',
    options: ['8 seconds', '8 minutes', '24 minutes', '2 hours'],
    correctIndex: 1,
    fact: 'Sunlight travels ~150 million km in about 8 minutes and 20 seconds.',
  },
  {
    topic: 'Sports',
    prompt: 'In Test Cricket, what is the standard length of the pitch between the two sets of stumps?',
    options: ['18 yards', '20 yards', '22 yards', '25 yards'],
    correctIndex: 2,
    fact: 'A cricket pitch is 22 yards (20.12 meters) from bowling crease to bowling crease.',
  },
  {
    topic: 'Sports',
    prompt: 'Which country won the very first FIFA World Cup in 1930?',
    options: ['Brazil', 'Italy', 'Uruguay', 'Argentina'],
    correctIndex: 2,
    fact: 'Host nation Uruguay defeated Argentina 4–2 in the 1930 final in Montevideo.',
  },
  {
    topic: 'Sports',
    prompt: 'How many squares are on a standard chessboard?',
    options: ['48', '64', '72', '81'],
    correctIndex: 1,
    fact: 'An 8×8 chessboard contains 64 alternating light and dark squares.',
  },
  {
    topic: 'Sports',
    prompt: 'In Formula 1, what color flag signals the end of the race or qualifying session?',
    options: ['Red flag', 'Blue flag', 'Checkered flag', 'White flag'],
    correctIndex: 2,
    fact: 'The black-and-white checkered flag waves as cars cross the finish line.',
  },
  {
    topic: 'Sports',
    prompt: 'Which country won the 1992 Cricket World Cup final at the Melbourne Cricket Ground?',
    options: ['England', 'Australia', 'Pakistan', 'West Indies'],
    correctIndex: 2,
    fact: 'Pakistan won the 1992 World Cup under the captaincy of Imran Khan.',
  },
  {
    topic: 'Geography',
    prompt: 'Which mountain range contains K2, the second-highest peak on Earth?',
    options: ['Andes', 'Karakoram', 'Alps', 'Caucasus'],
    correctIndex: 1,
    fact: 'K2 (8,611 m) stands in the Karakoram range on the Pakistan–China border.',
  },
  {
    topic: 'Geography',
    prompt: 'Which river flows through Cairo, Egypt?',
    options: ['Tigris', 'Nile', 'Congo', 'Danube'],
    correctIndex: 1,
    fact: 'The Nile flows northward through northeastern Africa into the Mediterranean Sea.',
  },
  {
    topic: 'Geography',
    prompt: 'What is the capital city of Australia?',
    options: ['Sydney', 'Melbourne', 'Canberra', 'Brisbane'],
    correctIndex: 2,
    fact: 'Canberra was chosen as a compromise capital between Sydney and Melbourne in 1908.',
  },
  {
    topic: 'Geography',
    prompt: 'Which ocean is the deepest on Earth, home to the Mariana Trench?',
    options: ['Atlantic Ocean', 'Indian Ocean', 'Pacific Ocean', 'Southern Ocean'],
    correctIndex: 2,
    fact: 'Challenger Deep in the Pacific Ocean reaches nearly 11,000 meters below sea level.',
  },
  {
    topic: 'Geography',
    prompt: 'Mount Fuji is an iconic volcanic peak located in which country?',
    options: ['South Korea', 'Japan', 'Indonesia', 'Philippines'],
    correctIndex: 1,
    fact: 'Mount Fuji rises 3,776 meters on the island of Honshu, Japan.',
  },
  {
    topic: 'Logic & Tech',
    prompt: 'In binary numbers, what decimal value does 10110 represent?',
    options: ['18', '20', '22', '24'],
    correctIndex: 2,
    fact: '16 + 0 + 4 + 2 + 0 = 22.',
  },
  {
    topic: 'Logic & Tech',
    prompt: 'What is the next number in the sequence: 2, 6, 12, 20, 30, __?',
    options: ['38', '40', '42', '44'],
    correctIndex: 2,
    fact: 'Differences increase by 2 each step (+4, +6, +8, +10, +12 → 30 + 12 = 42).',
  },
  {
    topic: 'Logic & Tech',
    prompt: 'Which data structure follows the Last-In, First-Out (LIFO) principle?',
    options: ['Queue', 'Stack', 'Linked List', 'Hash Table'],
    correctIndex: 1,
    fact: 'Like a stack of plates, the last element pushed is the first element popped.',
  },
  {
    topic: 'Logic & Tech',
    prompt: 'How many bits make up one byte?',
    options: ['4', '8', '16', '32'],
    correctIndex: 1,
    fact: 'One byte consists of 8 bits, capable of representing 256 distinct values.',
  },
  {
    topic: 'Logic & Tech',
    prompt: 'If a train travels 90 km in 45 minutes, what is its average speed?',
    options: ['100 km/h', '110 km/h', '120 km/h', '135 km/h'],
    correctIndex: 2,
    fact: '45 minutes is 0.75 hours; 90 / 0.75 = 120 km/h.',
  },
];

const TOPICS: QuizTopic[] = ['Mixed', 'Science', 'Sports', 'Geography', 'Logic & Tech'];

export const QuizGame: React.FC<QuizGameProps> = ({ bestScore, onGameEnd }) => {
  const [phase, setPhase] = useState<GameLifecycle>('TITLE_MENU');
  const [selectedTopic, setSelectedTopic] = useState<QuizTopic>('Mixed');
  const [deck, setDeck] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [lifelineUsed, setLifelineUsed] = useState(false);
  const [eliminated, setEliminated] = useState<number[]>([]);

  const startQuiz = useCallback(
    (topic: QuizTopic) => {
      const pool =
        topic === 'Mixed'
          ? [...QUESTION_BANK]
          : QUESTION_BANK.filter((q) => q.topic === topic);
      const shuffled = pool.sort(() => Math.random() - 0.5).slice(0, 10);
      setDeck(shuffled);
      setIndex(0);
      setScore(0);
      setStreak(0);
      setCorrectCount(0);
      setTimeLeft(15);
      setPickedOption(null);
      setLifelineUsed(false);
      setEliminated([]);
      setPhase('PLAYING');
      arcadeAudio.click();
    },
    []
  );

  const currentQuestion = deck[index];

  const handleSelectOption = useCallback(
    (optIdx: number) => {
      if (phase !== 'PLAYING' || pickedOption !== null || !currentQuestion) return;
      if (eliminated.includes(optIdx)) return;

      setPickedOption(optIdx);
      const isCorrect = optIdx === currentQuestion.correctIndex;
      if (isCorrect) {
        const nextStreak = streak + 1;
        const speedBonus = timeLeft * 10;
        const streakBonus = (nextStreak - 1) * 25;
        const gained = 100 + speedBonus + streakBonus;
        setScore((s) => s + gained);
        setStreak(nextStreak);
        setCorrectCount((c) => c + 1);
        arcadeAudio.score();
      } else {
        setStreak(0);
        arcadeAudio.error();
      }
    },
    [currentQuestion, eliminated, phase, pickedOption, streak, timeLeft]
  );

  const handleNext = useCallback(() => {
    if (index + 1 >= deck.length) {
      setPhase('GAME_OVER');
      arcadeAudio.fanfare();
      onGameEnd(score);
    } else {
      setIndex((i) => i + 1);
      setTimeLeft(15);
      setPickedOption(null);
      setEliminated([]);
      arcadeAudio.click();
    }
  }, [deck.length, index, onGameEnd, score]);

  // Question countdown
  useEffect(() => {
    if (phase !== 'PLAYING' || pickedOption !== null) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPickedOption(-1); // Timeout
          setStreak(0);
          arcadeAudio.error();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, pickedOption]);

  // Keyboard 1-4 selection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      if (pickedOption === null && ['1', '2', '3', '4'].includes(e.key)) {
        handleSelectOption(Number(e.key) - 1);
      } else if (pickedOption !== null && (e.key === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handleSelectOption, phase, pickedOption]);

  const useFiftyFifty = () => {
    if (lifelineUsed || pickedOption !== null || !currentQuestion) return;
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== currentQuestion.correctIndex);
    const removed = wrongIndices.sort(() => Math.random() - 0.5).slice(0, 2);
    setEliminated(removed);
    setLifelineUsed(true);
    arcadeAudio.click();
  };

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
              <div className="text-xs text-slate-400">Question</div>
              <div className="font-mono text-xl font-bold text-indigo-400">
                {phase === 'TITLE_MENU' ? `0/${selectedTopic === 'Mixed' ? 10 : 5}` : `${index + 1}/${deck.length}`}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Timer</div>
              <div className={`font-mono text-xl font-bold ${timeLeft <= 4 ? 'text-rose-400' : 'text-amber-400'}`}>
                {timeLeft}s
              </div>
            </div>
          </div>

          {phase === 'PLAYING' && (
            <button
              type="button"
              disabled={lifelineUsed || pickedOption !== null}
              onClick={useFiftyFifty}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-indigo-300 hover:bg-indigo-200 disabled:bg-slate-800 disabled:text-slate-500 rounded-lg transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{lifelineUsed ? '50/50 Used' : '50/50 Lifeline'}</span>
            </button>
          )}
        </div>

        <div className="p-6 sm:p-8 min-h-[380px] flex flex-col justify-between bg-[#0B1120]">
          {phase === 'TITLE_MENU' && (
            <div className="max-w-lg mx-auto my-auto text-center space-y-5">
              <h2 className="font-display text-2xl font-bold text-white">Brain Spark Trivia</h2>
              <p className="text-sm text-slate-300">
                Choose a topic deck below. Answer quickly for speed bonuses, build streaks, and save your 50/50 lifeline for tough rounds.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {TOPICS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedTopic(t)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                      selectedTopic === t
                        ? 'bg-indigo-400 text-slate-950'
                        : 'bg-[#131C31] border border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => startQuiz(selectedTopic)}
                className="w-full py-3 px-6 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors"
              >
                Start {selectedTopic} Quiz
              </button>
            </div>
          )}

          {phase === 'PLAYING' && currentQuestion && (
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-medium text-indigo-300">
                  {currentQuestion.topic} <span aria-hidden="true">·</span> Streak {streak}x
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                  {currentQuestion.prompt}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQuestion.options.map((opt, optIdx) => {
                  const isRemoved = eliminated.includes(optIdx);
                  const isAnswered = pickedOption !== null;
                  const isCorrect = optIdx === currentQuestion.correctIndex;
                  const isPicked = pickedOption === optIdx;

                  let styleClass =
                    'bg-[#131C31] border-slate-700 hover:border-indigo-400 text-slate-100';
                  if (isRemoved) {
                    styleClass = 'bg-slate-900/40 border-slate-800/50 text-slate-600 cursor-not-allowed';
                  } else if (isAnswered) {
                    if (isCorrect) {
                      styleClass = 'bg-emerald-950/60 border-emerald-400 text-emerald-100';
                    } else if (isPicked) {
                      styleClass = 'bg-rose-950/60 border-rose-400 text-rose-100';
                    } else {
                      styleClass = 'bg-[#131C31]/60 border-slate-800 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={isRemoved || isAnswered}
                      onClick={() => handleSelectOption(optIdx)}
                      className={`p-4 text-left border rounded-xl transition-colors flex items-center justify-between gap-3 ${styleClass}`}
                    >
                      <span className="text-sm font-medium">
                        <span className="font-mono text-xs text-slate-400 mr-2">{optIdx + 1}.</span>
                        {isRemoved ? '—' : opt}
                      </span>
                      {isAnswered && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                      {isAnswered && isPicked && !isCorrect && <XCircle className="w-4 h-4 text-rose-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {pickedOption !== null && (
                <div className="p-4 bg-[#131C31] border border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-xs text-slate-300 leading-relaxed">{currentQuestion.fact}</p>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="px-5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {index + 1 >= deck.length ? 'Finish Quiz' : 'Next Question'}
                  </button>
                </div>
              )}
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="max-w-md mx-auto my-auto text-center space-y-4">
              <div className="text-xs font-semibold text-indigo-300">QUIZ COMPLETE</div>
              <h2 className="font-display text-3xl font-bold text-white tabular-nums">{score} pts</h2>
              <p className="text-sm text-slate-300">
                You answered {correctCount} out of {deck.length} questions correctly.
              </p>
              <div className="text-xs text-slate-400 tabular-nums">
                Personal Best: <span className="font-mono text-white font-semibold">{bestScore} pts</span>
              </div>
              <button
                type="button"
                onClick={() => startQuiz(selectedTopic)}
                className="w-full py-2.5 px-5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
              >
                Play Another Round
              </button>
            </div>
          )}
        </div>
      </div>

      <aside className="lg:col-span-4 bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-lg font-bold text-white">Scoring Rules</h3>
        <ul className="space-y-3 text-sm text-slate-300">
          <li>Correct Answer: +100 base points</li>
          <li>Speed Bonus: +10 pts per second left on clock</li>
          <li>Answer Streak: +25 pts per consecutive hit</li>
          <li>Keys 1–4 select answers quickly</li>
        </ul>
      </aside>
    </div>
  );
};
