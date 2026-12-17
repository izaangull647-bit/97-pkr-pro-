import React from 'react';
import { ArrowLeft, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { GameCatalogItem, GameScoreRecord } from '../types/arcade';

interface GameFrameProps {
  game: GameCatalogItem;
  scoreRecord?: GameScoreRecord;
  muted: boolean;
  onToggleMute: () => void;
  onBack: () => void;
  onRestart?: () => void;
  children: React.ReactNode;
}

export const GameFrame: React.FC<GameFrameProps> = ({
  game,
  scoreRecord,
  muted,
  onToggleMute,
  onBack,
  onRestart,
  children,
}) => {
  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F1F5F9] flex flex-col">
      <header className="border-b border-slate-800/90 bg-[#0E1629]/95 backdrop-blur-sm">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All Games</span>
            </button>

            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white truncate">
                {game.title}
              </h1>
              <p className="text-xs text-slate-400 truncate hidden sm:block">
                {game.category} <span aria-hidden="true">·</span> {game.mechanicLabel}
                {game.urduNote ? (
                  <>
                    {' '}
                    <span aria-hidden="true">·</span> {game.urduNote}
                  </>
                ) : null}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-sm text-slate-300 pr-2 border-r border-slate-800 tabular-nums">
              <span className="text-slate-400">Best:</span>
              <span className="font-mono font-semibold text-amber-400">
                {scoreRecord?.bestScore ?? 0} {game.scoreUnit}
              </span>
            </div>

            {onRestart && (
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                title="Restart game"
              >
                <RotateCcw className="w-4 h-4" />
                <span className="hidden sm:inline">Restart</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="inline-flex items-center justify-center w-10 h-10 text-slate-200 bg-slate-800/80 hover:bg-slate-700 rounded-lg transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col">
        {children}
      </main>
    </div>
  );
};
