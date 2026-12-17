import React, { useMemo, useState } from 'react';
import { Play, RotateCcw, Shuffle, Trophy, Volume2, VolumeX } from 'lucide-react';
import { GAME_CATALOG } from '../data/games';
import { GameCatalogItem, GameCategory, GameId, ScoreBoardMap } from '../types/arcade';
import { GameCoverVisual } from './GameCoverVisual';

interface LobbyViewProps {
  scores: ScoreBoardMap;
  muted: boolean;
  onToggleMute: () => void;
  onSelectGame: (gameId: GameId) => void;
  onResetScores: () => void;
}

const CATEGORIES: GameCategory[] = ['All', 'Sports', 'Action', 'Brain & Board'];

export const LobbyView: React.FC<LobbyViewProps> = ({
  scores,
  muted,
  onToggleMute,
  onSelectGame,
  onResetScores,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<GameCategory>('All');
  const [confirmReset, setConfirmReset] = useState(false);

  const featuredGame = GAME_CATALOG[0]; // Coral Cannon Arcade (Fish Shooting)

  const filteredGames = useMemo(() => {
    if (selectedCategory === 'All') return GAME_CATALOG;
    return GAME_CATALOG.filter((g) => g.category === selectedCategory);
  }, [selectedCategory]);

  const totalPlays = useMemo(
    () => Object.values(scores).reduce((acc, rec) => acc + (rec?.gamesPlayed ?? 0), 0),
    [scores]
  );

  const bestOverallCount = useMemo(
    () => Object.values(scores).filter((rec) => (rec?.bestScore ?? 0) > 0).length,
    [scores]
  );

  const handleRandomPlay = () => {
    const pick = GAME_CATALOG[Math.floor(Math.random() * GAME_CATALOG.length)];
    onSelectGame(pick.id);
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F1F5F9] flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0B1120]/95 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            PlayMela Arcade
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a
              href="#library"
              onClick={() => setSelectedCategory('All')}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              All Games
            </a>
            <a
              href="#library"
              onClick={() => setSelectedCategory('Sports')}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Sports
            </a>
            <a
              href="#library"
              onClick={() => setSelectedCategory('Action')}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Action
            </a>
            <a
              href="#library"
              onClick={() => setSelectedCategory('Brain & Board')}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Brain &amp; Board
            </a>
            <a
              href="#scores"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              High Scores
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleRandomPlay}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <Shuffle className="w-4 h-4" />
              <span>Random Game</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-10 space-y-16">
        {/* Hero Spotlight Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between bg-[#131C31] border border-slate-800 rounded-2xl p-6 sm:p-8">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
                <span>9 Playable Games</span>
                <span aria-hidden="true">·</span>
                <span>Pure Entertainment · No Betting</span>
                <span aria-hidden="true">·</span>
                <span dir="rtl" className="text-amber-300 font-medium">
                  صرف تفریحی، بغیر شرط
                </span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.1] text-balance max-w-xl">
                Nine Classic Games in One Fast Arcade
              </h1>

              <p className="text-base text-slate-300 leading-relaxed max-w-xl">
                Cast a line at sunrise, chase a floodlit Super Over, weave through night highway traffic, or challenge the Chess engine. Every game runs locally in your browser with free unlimited play.
              </p>
            </div>

            <div className="pt-8 mt-8 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectGame(featuredGame.id)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play Coral Cannon</span>
                </button>
                <a
                  href="#library"
                  className="inline-flex items-center px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Browse All 9
                </a>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-400 tabular-nums">
                <span>
                  Played: <strong className="text-slate-100 font-mono">{totalPlays}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Records Set: <strong className="text-slate-100 font-mono">{bestOverallCount}/9</strong>
                </span>
              </div>
            </div>
          </div>

          <div
            onClick={() => onSelectGame(featuredGame.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectGame(featuredGame.id);
              }
            }}
            className="lg:col-span-5 group relative rounded-2xl overflow-hidden border border-slate-800 bg-[#131C31] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 min-h-[280px]"
          >
            <GameCoverVisual game={featuredGame} className="w-full h-full lg:min-h-[340px]" />
            <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-[#0B1120] via-[#0B1120]/85 to-transparent">
              <div className="text-xs font-medium text-cyan-300 mb-1">
                Featured Arcade <span aria-hidden="true">·</span> {featuredGame.urduNote}
              </div>
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">{featuredGame.title}</h2>
                  <p className="text-xs text-slate-300 mt-1 line-clamp-1">{featuredGame.subtitle}</p>
                </div>
                <span className="px-3 py-1.5 text-xs font-semibold text-slate-950 bg-white rounded-md whitespace-nowrap shrink-0 group-hover:bg-amber-300 transition-colors">
                  Launch
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Game Library Section */}
        <section id="library" className="space-y-6 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Game Collection
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Select any game below to play immediately — progress saves to this browser.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 p-1 bg-[#131C31] border border-slate-800 rounded-lg">
                {CATEGORIES.map((category) => {
                  const active = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'bg-slate-100 text-slate-950'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onToggleMute}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 bg-[#131C31] border border-slate-800 hover:text-white hover:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                <span>{muted ? 'Sound Off' : 'Sound On'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGames.map((game: GameCatalogItem) => {
              const record = scores[game.id];
              return (
                <article
                  key={game.id}
                  onClick={() => onSelectGame(game.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectGame(game.id);
                    }
                  }}
                  className="group bg-[#131C31] border border-slate-800 hover:border-slate-600 rounded-xl overflow-hidden flex flex-col cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <GameCoverVisual game={game} className="aspect-[4/3] w-full" />

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-400 mb-1.5">
                        <span>
                          {game.category} <span aria-hidden="true">·</span> {game.mechanicLabel}
                        </span>
                        <span className="font-mono tabular-nums text-amber-400 font-medium">
                          Best: {record?.bestScore ?? 0}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-white group-hover:text-amber-300 transition-colors">
                        {game.title}
                      </h3>

                      <p className="text-sm text-slate-300 mt-1.5 line-clamp-2 leading-relaxed">
                        {game.subtitle}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-400 truncate">
                        {game.urduNote ? game.urduNote : game.controlsSummary.split('·')[0].trim()}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-slate-100 group-hover:bg-amber-400 rounded-md transition-colors whitespace-nowrap shrink-0">
                        <Play className="w-3 h-3 fill-current" />
                        <span>Play</span>
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Personal High Scores Table */}
        <section id="scores" className="space-y-4 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <h2 className="font-display text-2xl font-bold text-white tracking-tight">
                  Personal Scoreboard
                </h2>
                <p className="text-sm text-slate-400">
                  Local browser records across all nine arcade titles.
                </p>
              </div>
            </div>

            {totalPlays > 0 && (
              <div className="flex items-center gap-2">
                {confirmReset ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onResetScores();
                        setConfirmReset(false);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-[#131C31] border border-slate-800 hover:text-white rounded-lg transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Records</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="bg-[#131C31] border border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400">
                    <th className="py-3.5 px-5">Game</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4 text-right">Plays</th>
                    <th className="py-3.5 px-4 text-right">Last Score</th>
                    <th className="py-3.5 px-4 text-right">Best Record</th>
                    <th className="py-3.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {GAME_CATALOG.map((game) => {
                    const rec = scores[game.id];
                    return (
                      <tr key={game.id} className="hover:bg-slate-800/35 transition-colors">
                        <td className="py-3.5 px-5 font-medium text-white whitespace-nowrap">
                          {game.title}
                        </td>
                        <td className="py-3.5 px-4 text-slate-400 whitespace-nowrap">
                          {game.category}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-300">
                          {rec?.gamesPlayed ?? 0}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-300">
                          {rec ? `${rec.lastScore} ${game.scoreUnit}` : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-amber-400">
                          {rec ? `${rec.bestScore} ${game.scoreUnit}` : '—'}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectGame(game.id)}
                            className="px-3 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-amber-400 hover:text-slate-950 rounded-md transition-colors"
                          >
                            Play
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6 mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <span>PlayMela Arcade · 9 Free Browser Games</span>
          <span>Purely for entertainment, no betting or wagering · صرف تفریحی، بغیر شرط</span>
        </div>
      </footer>
    </div>
  );
};
