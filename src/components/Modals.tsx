import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { SoundEngine } from '../game/audio';
import { isFaderMixValid, isTunerNeedleInZone } from '../game/rules';
import type { ActiveModal, ConcertSummary, GameStatus } from '../game/types';
import { TOURBUS_CODE, TUNER_STRINGS, VENUE_PHOTOS } from '../game/worldData';

interface ModalsProps {
  status: GameStatus;
  activeModal: ActiveModal;
  concertSummary: ConcertSummary | null;
  sfx: SoundEngine;
  onCloseModal: () => void;
  onBusSuccess: () => void;
  onTunerSuccess: () => void;
  onSynthClose: () => void;
  onMixerSuccess: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  onReplayConcert: () => void;
}

export const Modals: React.FC<ModalsProps> = ({
  status,
  activeModal,
  concertSummary,
  sfx,
  onCloseModal,
  onBusSuccess,
  onTunerSuccess,
  onSynthClose,
  onMixerSuccess,
  onResume,
  onRestart,
  onReturnToTitle,
  onReplayConcert,
}) => {
  // Keypad state
  const [keypadCode, setKeypadCode] = useState('');
  const [keypadError, setKeypadError] = useState(false);

  // Tuner state
  const [tunerStep, setTunerStep] = useState(0);
  const [needlePos, setNeedlePos] = useState(10);

  // FOH Mixer state
  const [faders, setFaders] = useState<[number, number, number, number]>([40, 95, 25, 55]);
  const [mixerError, setMixerError] = useState(false);

  // Image fallback tracker
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (activeModal === 'keypad') {
      setKeypadCode('');
      setKeypadError(false);
    }
    if (activeModal === 'mixer') {
      setMixerError(false);
    }
  }, [activeModal]);

  useEffect(() => {
    if (activeModal !== 'tuner') return;
    setTunerStep(0);
    setNeedlePos(10);
    let pos = 10;
    let dir = 1;
    const id = window.setInterval(() => {
      pos += dir * 2.4;
      if (pos >= 96) {
        pos = 96;
        dir = -1;
      }
      if (pos <= 0) {
        pos = 0;
        dir = 1;
      }
      setNeedlePos(pos);
    }, 20);
    return () => clearInterval(id);
  }, [activeModal]);

  const handleKeypadKey = (k: string) => {
    sfx.playClick();
    setKeypadError(false);
    if (k === 'C') {
      setKeypadCode('');
      return;
    }
    if (k === 'OK') {
      if (keypadCode === TOURBUS_CODE) {
        onBusSuccess();
      } else {
        sfx.playError();
        setKeypadCode('');
        setKeypadError(true);
      }
      return;
    }
    if (keypadCode.length < 4) {
      setKeypadCode((prev) => prev + k);
    }
  };

  const handleTunerHit = () => {
    if (isTunerNeedleInZone(needlePos)) {
      sfx.playTone(TUNER_STRINGS[tunerStep].freq, 'triangle', 0.4, 0.24);
      if (tunerStep + 1 >= TUNER_STRINGS.length) {
        onTunerSuccess();
      } else {
        setTunerStep((s) => s + 1);
      }
    } else {
      sfx.playError();
    }
  };

  const handleFaderChange = (idx: number, val: number) => {
    setMixerError(false);
    setFaders((prev) => {
      const next: [number, number, number, number] = [...prev] as [number, number, number, number];
      next[idx] = val;
      return next;
    });
    const freqs = [330, 220, 110, 146.83];
    sfx.playTone(freqs[idx], 'triangle', 0.08, (val / 100) * 0.12);
  };

  const handleValidateMix = () => {
    if (isFaderMixValid(faders)) {
      onMixerSuccess();
    } else {
      sfx.playError();
      setMixerError(true);
    }
  };

  // Pause Modal
  if (status === 'paused' && activeModal === null) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      >
        <div className="w-full max-w-sm rounded-xl border border-amber-500/60 bg-[#101420] p-6 text-center shadow-2xl">
          <h2 id="pause-title" className="font-display text-2xl font-bold text-amber-400">
            PAUSE — L&apos;USINE
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            La régie est en attente. Reprends la visite ou relance la soirée.
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              Reprendre
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="rounded-lg border border-slate-700 bg-[#181e30] px-4 py-2.5 text-sm font-semibold text-slate-100 hover:border-amber-400"
            >
              Recommencer
            </button>
            <button
              type="button"
              onClick={onReturnToTitle}
              className="rounded-lg border border-slate-700 bg-[#141826] px-4 py-2.5 text-sm font-semibold text-slate-300 hover:border-slate-500"
            >
              Écran Titre
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Victory Modal
  if (status === 'gameover' && concertSummary) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="victory-title"
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
      >
        <div className="w-full max-w-md rounded-xl border border-amber-500/70 bg-[#101420] p-6 text-center shadow-2xl">
          <h2 id="victory-title" className="font-display text-3xl font-extrabold text-amber-400">
            TRIOMPHE À L&apos;USINE !
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Tu as fait vibrer les 480 m² de la Grande Salle et la scène de 164,5 m² !
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2 text-left">
            <div className="rounded-lg border border-slate-800 bg-[#161b2a] p-3">
              <div className="text-[11px] text-slate-400">Score</div>
              <div className="font-mono-tabular text-lg font-bold text-slate-100">
                {concertSummary.score}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#161b2a] p-3">
              <div className="text-[11px] text-slate-400">Précision</div>
              <div className="font-mono-tabular text-lg font-bold text-teal-300">
                {concertSummary.accuracy}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#161b2a] p-3">
              <div className="text-[11px] text-slate-400">Combo Max</div>
              <div className="font-mono-tabular text-lg font-bold text-amber-400">
                x{concertSummary.maxCombo}
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-lg border border-amber-500/40 bg-[#161b2a] px-4 py-2.5 text-sm font-bold text-amber-300">
            Rang : {concertSummary.rank} · {concertSummary.hits}/{concertSummary.totalNotes} notes
          </div>

          <div className="mt-5 flex gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onReplayConcert}
              className="flex-1 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              Rejouer le Concert
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="flex-1 rounded-lg border border-slate-700 bg-[#181e30] px-4 py-2.5 text-sm font-semibold text-slate-100 hover:border-amber-400"
            >
              Nouvelle Partie
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === null) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
    >
      {/* Photos & Plans Modal */}
      {activeModal === 'gallery' && (
        <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-amber-500/60 bg-[#101420] p-5 shadow-2xl">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-amber-400">
              L&apos;Usine — Photos &amp; Plans Architecte
            </h2>
            <button
              type="button"
              aria-label="Fermer la galerie"
              onClick={onCloseModal}
              className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-amber-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {VENUE_PHOTOS.map((p, idx) => (
              <div
                key={p.title}
                className="overflow-hidden rounded-lg border border-slate-800 bg-[#161b2a]"
              >
                {brokenImages[idx] ? (
                  <div className="flex h-36 items-center justify-center bg-[#1b2234] p-4 text-center text-xs font-semibold text-amber-300">
                    {p.title}
                  </div>
                ) : (
                  <img
                    src={p.url}
                    alt={p.title}
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenImages((b) => ({ ...b, [idx]: true }))}
                    className="h-36 w-full object-cover"
                  />
                )}
                <div className="p-2.5 text-xs text-slate-300">
                  <strong className="block text-slate-100">{p.title}</strong>
                  <span className="mt-0.5 block text-slate-400">{p.desc}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 rounded-lg border border-slate-800 bg-[#161b2a] p-3 text-xs leading-relaxed text-slate-300">
            <strong className="block text-teal-300">
              Fiche Technique Réelle (Plan Frédérik Rill A93_405) :
            </strong>
            · Grande Salle (027) : 480 m² (31,5 m × 15 m), pierres sèches, 4 arches noires, gradin
            bleu modulable ou fosse 1 400 pl.
            <br />
            · Grande Scène (028) : 164,5 m² (15 m × 11,20 m), +1,00 m, hauteur sous pont 7,20 m
            (Mother Trust 700, Ponts mobiles 300).
            <br />
            · Café-Musique (004) : 173,5 m², bar courbe, scène 35,5 m² (+0,65 m), 300–350 pl.
            <br />· Coulisses &amp; Studios : Flight Case 75 m², Loges 01-03, Studios 1 &amp; 2
            (Niv. 00) et Studios 3, 4 &amp; 5 (Niv. 01 à +3,64 m).
          </div>

          <button
            type="button"
            onClick={onCloseModal}
            className="mt-4 w-full rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            Retour à la visite 3D
          </button>
        </div>
      )}

      {/* Tourbus Keypad Modal */}
      {activeModal === 'keypad' && (
        <div className="w-full max-w-sm rounded-xl border border-amber-500/60 bg-[#101420] p-5 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-amber-400">Coffre du Tourbus</h2>
          <p className="mt-1 text-xs text-slate-300">
            Année d&apos;inauguration officielle de L&apos;Usine d&apos;Istres
          </p>

          <div className="my-3 rounded-lg border border-slate-800 bg-[#080a10] py-2.5 font-mono-tabular text-2xl font-bold tracking-[0.4em] text-teal-300">
            {keypadError ? 'ERR!' : keypadCode.padEnd(4, '-')}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => handleKeypadKey(k)}
                className="rounded-lg border border-slate-700 bg-[#181e30] py-2.5 text-sm font-bold text-slate-100 hover:border-amber-400"
              >
                {k}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onCloseModal}
            className="mt-3 w-full rounded-lg border border-slate-700 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Guitar Tuner Modal */}
      {activeModal === 'tuner' && (
        <div className="w-full max-w-md rounded-xl border border-amber-500/60 bg-[#101420] p-5 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-amber-400">
            Balance — Café-Musique (35,5 m²)
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Clique sur <strong>ACCORDER</strong> quand le curseur rouge passe dans la zone cyan.
            <br />
            Corde :{' '}
            <strong className="text-amber-400">{TUNER_STRINGS[tunerStep]?.name}</strong>
          </p>

          <div className="relative my-5 h-9 overflow-hidden rounded-lg border border-slate-700 bg-[#080a10]">
            <div className="absolute bottom-0 top-0 left-[42%] w-[16%] border-x-2 border-teal-400 bg-teal-400/30" />
            <div
              className="absolute bottom-0.5 top-0.5 w-1.5 rounded bg-rose-500"
              style={{ left: `${needlePos}%` }}
            />
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={handleTunerHit}
              className="flex-1 rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              ACCORDER !
            </button>
            <button
              type="button"
              onClick={onCloseModal}
              className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300"
            >
              Quitter
            </button>
          </div>
        </div>
      )}

      {/* Studio 5 Synth Pad Modal */}
      {activeModal === 'synth' && (
        <div className="w-full max-w-md rounded-xl border border-amber-500/60 bg-[#101420] p-5 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-amber-400">
            Studio 5 (26,5 m² · Niveau 01)
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Teste les 4 pads du synthé de répétition pour chauffer l&apos;étage (+10% Hype).
          </p>

          <div className="my-4 grid grid-cols-2 gap-2.5">
            {[
              { label: 'Kick Sub', fn: () => sfx.playKick(0.35) },
              { label: 'Snare Clap', fn: () => sfx.playSnare(0.25) },
              { label: 'Bass Acid', fn: () => sfx.playTone(110, 'sawtooth', 0.3, 0.16, 75) },
              { label: 'Lead Synth', fn: () => sfx.playTone(440, 'square', 0.28, 0.14, 660) },
            ].map((pad) => (
              <button
                key={pad.label}
                type="button"
                onClick={pad.fn}
                className="rounded-xl border-2 border-teal-400/70 bg-[#161b2a] py-5 text-sm font-bold text-slate-100 hover:bg-teal-400/15"
              >
                {pad.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onSynthClose}
            className="w-full rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            Valider &amp; Fermer
          </button>
        </div>
      )}

      {/* FOH Mixer Modal */}
      {activeModal === 'mixer' && (
        <div className="w-full max-w-md rounded-xl border border-amber-500/60 bg-[#101420] p-5 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-amber-400">
            Balance Console FOH — Grande Salle
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Aligne les 4 faders entre <strong>70% et 85%</strong> pour caler le son des 480 m².
          </p>

          <div className="my-4 space-y-2.5 text-left">
            {['Voix Leader', 'Guitare Saturée', 'Basse', 'Batterie Façade'].map((label, idx) => {
              const val = faders[idx];
              const inRange = val >= 70 && val <= 85;
              return (
                <div key={label} className="rounded-lg border border-slate-800 bg-[#161b2a] p-2.5">
                  <label className="mb-1 flex justify-between text-xs font-semibold text-slate-200">
                    <span>{label}</span>
                    <span
                      className={`font-mono-tabular ${
                        inRange ? 'text-teal-300' : 'text-amber-400'
                      }`}
                    >
                      {val}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={val}
                    onChange={(e) => handleFaderChange(idx, Number(e.target.value))}
                    className="w-full accent-teal-400"
                  />
                </div>
              );
            })}
          </div>

          {mixerError && (
            <p className="mb-3 text-xs font-semibold text-rose-400">
              Chaque tranche doit être réglée entre 70% et 85% !
            </p>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={handleValidateMix}
              className="flex-1 rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              VALIDER LA BALANCE
            </button>
            <button
              type="button"
              onClick={onCloseModal}
              className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
