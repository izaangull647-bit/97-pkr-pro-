import React, { useState } from 'react';
import { GameCatalogItem } from '../types/arcade';

interface GameCoverVisualProps {
  game: GameCatalogItem;
  className?: string;
}

const CustomGameSvg: React.FC<{ game: GameCatalogItem }> = ({ game }) => {
  if (game.id === 'puzzle') {
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full object-cover" aria-hidden="true">
        <defs>
          <linearGradient id="puzzleBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1E1B4B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#puzzleBg)" />
        <g opacity="0.14" stroke="#818CF8" strokeWidth="1">
          {[60, 120, 180, 240, 300, 360].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="300" />
          ))}
          {[60, 120, 180, 240].map((y) => (
            <line key={y} x1="0" y1={y} x2="400" y2={y} />
          ))}
        </g>
        {/* Faceted gems grid */}
        {[
          { x: 95, y: 65, fill: '#F43F5E', shape: 'diamond' },
          { x: 165, y: 65, fill: '#38BDF8', shape: 'hex' },
          { x: 235, y: 65, fill: '#FBBF24', shape: 'circle' },
          { x: 305, y: 65, fill: '#A855F7', shape: 'diamond' },
          { x: 95, y: 145, fill: '#34D399', shape: 'hex' },
          { x: 165, y: 145, fill: '#FBBF24', shape: 'star' },
          { x: 235, y: 145, fill: '#FBBF24', shape: 'circle' },
          { x: 305, y: 145, fill: '#FBBF24', shape: 'circle' },
          { x: 95, y: 225, fill: '#38BDF8', shape: 'hex' },
          { x: 165, y: 225, fill: '#A855F7', shape: 'diamond' },
          { x: 235, y: 225, fill: '#34D399', shape: 'hex' },
          { x: 305, y: 225, fill: '#F43F5E', shape: 'diamond' },
        ].map((g, i) => (
          <g key={i} transform={`translate(${g.x}, ${g.y})`}>
            <rect x="-26" y="-26" width="52" height="52" rx="10" fill="#0F172A" fillOpacity="0.6" stroke="#334155" />
            {g.shape === 'diamond' && (
              <polygon points="0,-18 18,0 0,18 -18,0" fill={g.fill} stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />
            )}
            {g.shape === 'hex' && (
              <polygon points="0,-18 16,-9 16,9 0,18 -16,9 -16,-9" fill={g.fill} stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />
            )}
            {g.shape === 'circle' && (
              <circle r="16" fill={g.fill} stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />
            )}
            {g.shape === 'star' && (
              <g>
                <circle r="21" fill="#FBBF24" fillOpacity="0.2" />
                <polygon
                  points="0,-19 5,-6 19,-6 8,3 12,17 0,9 -12,17 -8,3 -19,-6 -5,-6"
                  fill="#FDE047"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              </g>
            )}
          </g>
        ))}
        {/* Match highlight */}
        <rect x="132" y="112" width="206" height="66" rx="14" fill="none" stroke="#FDE047" strokeWidth="2.5" strokeDasharray="6 4" />
      </svg>
    );
  }

  if (game.id === 'arcade-target') {
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full object-cover" aria-hidden="true">
        <defs>
          <linearGradient id="targetBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2A1215" />
            <stop offset="100%" stopColor="#111827" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#targetBg)" />
        {/* Gallery rails */}
        <rect x="0" y="96" width="400" height="8" fill="#475569" />
        <rect x="0" y="210" width="400" height="10" fill="#334155" />
        {/* Side target */}
        <g transform="translate(88, 92)">
          <circle r="30" fill="#F8FAFC" />
          <circle r="21" fill="#EF4444" />
          <circle r="11" fill="#F8FAFC" />
          <circle r="5" fill="#EF4444" />
        </g>
        {/* Center main bullseye */}
        <g transform="translate(208, 152)">
          <circle r="56" fill="#0F172A" fillOpacity="0.5" />
          <circle r="50" fill="#F8FAFC" />
          <circle r="38" fill="#DC2626" />
          <circle r="26" fill="#F8FAFC" />
          <circle r="14" fill="#DC2626" />
          <circle r="6" fill="#FBBF24" />
          {/* Dart embedded */}
          <line x1="0" y1="0" x2="36" y2="-32" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
          <polygon points="32,-28 45,-40 42,-26" fill="#38BDF8" />
        </g>
        {/* Bonus target */}
        <g transform="translate(324, 196)">
          <circle r="28" fill="#FEF3C7" />
          <circle r="19" fill="#D97706" />
          <circle r="9" fill="#FEF3C7" />
        </g>
        {/* Crosshair */}
        <g transform="translate(208, 152)" stroke="#FDE047" strokeWidth="2" opacity="0.85">
          <circle r="64" fill="none" strokeDasharray="8 6" />
          <line x1="-74" y1="0" x2="-56" y2="0" />
          <line x1="56" y1="0" x2="74" y2="0" />
          <line x1="0" y1="-74" x2="0" y2="-56" />
          <line x1="0" y1="56" x2="0" y2="74" />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 400 300" className="w-full h-full object-cover" aria-hidden="true">
      <defs>
        <linearGradient id="quizBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#172554" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#quizBg)" />
      <circle cx="200" cy="116" r="64" fill="#3B82F6" fillOpacity="0.16" />
      <circle cx="200" cy="116" r="46" fill="#1E293B" stroke="#60A5FA" strokeWidth="2" />
      <path
        d="M188 104 C188 94 212 94 212 105 C212 114 200 116 200 124"
        fill="none"
        stroke="#FBBF24"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="200" cy="136" r="3.5" fill="#FBBF24" />
      {/* 4 Option bars */}
      <rect x="64" y="186" width="128" height="32" rx="8" fill="#1E293B" stroke="#334155" />
      <rect x="208" y="186" width="128" height="32" rx="8" fill="#065F46" stroke="#10B981" strokeWidth="2" />
      <rect x="64" y="230" width="128" height="32" rx="8" fill="#1E293B" stroke="#334155" />
      <rect x="208" y="230" width="128" height="32" rx="8" fill="#1E293B" stroke="#334155" />
      <circle cx="226" cy="202" r="6" fill="#34D399" />
      <rect x="240" y="198" width="76" height="8" rx="4" fill="#A7F3D0" />
      <rect x="82" y="198" width="84" height="8" rx="4" fill="#475569" />
      <rect x="82" y="242" width="70" height="8" rx="4" fill="#475569" />
      <rect x="226" y="242" width="82" height="8" rx="4" fill="#475569" />
    </svg>
  );
};

export const GameCoverVisual: React.FC<GameCoverVisualProps> = ({ game, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  if (game.imageUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-slate-900 ${className}`}>
        <img
          src={game.imageUrl}
          alt={game.title}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1120]/70 via-transparent to-transparent" />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-slate-900 ${className}`}>
      <CustomGameSvg game={game} />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1120]/60 via-transparent to-transparent" />
    </div>
  );
};
