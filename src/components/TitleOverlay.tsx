import React from 'react';
import { Camera } from 'lucide-react';

interface TitleOverlayProps {
  onStart: () => void;
  onOpenGallery: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ onStart, onOpenGallery }) => {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12"
      style={{
        background:
          'linear-gradient(90deg, rgba(5,7,14,0.88) 0%, rgba(5,7,14,0.52) 48%, rgba(5,7,14,0.18) 100%)',
      }}
    >
      {/* Top quiet architectural reference */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs tracking-wider text-slate-300">
          <span>ISTRES · RN 569 RASSUEN</span>
          <span aria-hidden="true">·</span>
          <span>PLAN A93_405</span>
        </div>
        <button
          type="button"
          onClick={onOpenGallery}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-slate-600/70 bg-[#101420]/90 px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0"
        >
          <Camera className="h-4 w-4 text-amber-400" />
          Photos &amp; Plans
        </button>
      </div>

      {/* Left-third negative-space title lockup */}
      <div className="max-w-lg">
        {/* Custom industrial arch emblem SVG */}
        <svg
          viewBox="0 0 340 96"
          className="mb-4 h-20 w-auto md:h-24"
          role="img"
          aria-label="L'Usine Istres"
        >
          <path
            d="M12 84 V44 C12 18 44 10 64 10 C84 10 116 18 116 44 V84"
            fill="none"
            stroke="#ff9f1c"
            strokeWidth="4"
          />
          <path
            d="M28 84 V48 C28 30 48 24 64 24 C80 24 100 30 100 48 V84"
            fill="none"
            stroke="#2ec4b6"
            strokeWidth="2.5"
          />
          <line x1="6" y1="84" x2="122" y2="84" stroke="#eef1f8" strokeWidth="3" />
          <text
            x="138"
            y="50"
            fill="#eef1f8"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="800"
            fontSize="44"
            letterSpacing="2"
          >
            L&apos;USINE
          </text>
          <text
            x="140"
            y="76"
            fill="#ff9f1c"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="700"
            fontSize="20"
            letterSpacing="4"
          >
            ISTRES · SCÈNE 3D
          </text>
        </svg>

        <p className="max-w-md text-sm leading-relaxed text-slate-200 md:text-base">
          Explorez la Grande Salle de 480 m², le Café-Musique et les Studios de répétition,
          préparez la régie son et lumière avant 20h30, puis lancez le concert sur les 164,5 m²
          de scène.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="pointer-events-auto rounded-lg bg-amber-500 px-6 py-3 text-sm font-bold tracking-wide text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0"
          >
            ENTRER DANS L&apos;USINE
          </button>
        </div>
      </div>

      {/* Bottom flat borderless control hint */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
        <span>ZQSD / Flèches : Déplacement</span>
        <span aria-hidden="true">·</span>
        <span>Shift : Sprint</span>
        <span aria-hidden="true">·</span>
        <span>V : Caméra 3e/1re Pers.</span>
        <span aria-hidden="true">·</span>
        <span>Souris : Regarder</span>
        <span aria-hidden="true">·</span>
        <span>E : Interagir</span>
        <span aria-hidden="true">·</span>
        <span>Entrée : Démarrer</span>
      </div>
    </div>
  );
};
