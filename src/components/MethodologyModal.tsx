import React from 'react';
import { X, BookOpen, ShieldCheck, Info } from 'lucide-react';

interface MethodologyModalProps {
  open: boolean;
  onClose: () => void;
}

export const MethodologyModal: React.FC<MethodologyModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="methodology-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#0b1222] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-sky-500/15 p-2 text-sky-400">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 id="methodology-title" className="font-display text-lg font-bold text-white">
                Méthodologie, Formules & Sources
              </h2>
              <p className="text-xs text-slate-400">
                Transparence sur les calculs d’émissions et le jeu de données 2022–2026
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <div className="rounded-xl border border-sky-500/25 bg-sky-500/5 p-4">
            <div className="flex items-center gap-2 font-semibold text-sky-300 mb-1.5">
              <ShieldCheck className="h-4 w-4" />
              1. Calcul physique des émissions par appareil
            </div>
            <p className="text-xs text-slate-300/90">
              Chaque trajet utilise la <strong>distance orthodromique</strong> (grand cercle) entre
              les coordonnées réelles des aéroports, majorée d’une phase de roulage, décollage et
              montée (les vols ultra-courts consomment proportionnellement davantage de kérosène au
              kilomètre).
            </p>
            <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-slate-400">
              <li>
                <strong>Combustion directe (OACI / CORSIA) :</strong> 1 L de kérosène Jet A-1
                (0,80 kg/L) × 3,16 kg CO₂/kg = <strong className="text-slate-200">2,528 kg CO₂/L</strong>.
              </li>
              <li>
                <strong>Effets hors-CO₂ en altitude (option ×1,9, ADEME / GIEC) :</strong> intègre
                le forçage radiatif lié aux traînées de condensation et oxydes d’azote (NOx) en haute
                atmosphère. Activé par défaut pour refléter l’impact climatique réel, et désactivable
                d’un clic dans la barre supérieure.
              </li>
              <li>
                <strong>Consommations spécifiques par appareil :</strong> Dassault Falcon 7X (~1 475
                L/h), Gulfstream V (~1 620 L/h), Bombardier Global 7500 (~1 740 L/h), Gulfstream
                G650ER/G700 (~1 850–1 900 L/h), Embraer Lineage 1000E (~2 050 L/h), et Boeing
                767-200ER « Air Drake » (~5 650 L/h).
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
            <div className="font-semibold text-emerald-300 mb-1.5">
              2. Référentiels de comparaison (France & Climat)
            </div>
            <ul className="list-disc pl-5 space-y-1 text-xs text-slate-300/90">
              <li>
                <strong>Français moyen :</strong> <strong>8,3 t CO₂eq/an</strong> (empreinte carbone
                totale incluant les importations — SDES / Ministère de la Transition écologique,
                estimation 2025).
              </li>
              <li>
                <strong>Objectif Accord de Paris 2050 :</strong> <strong>2,0 t CO₂eq/an</strong> par
                personne pour limiter le réchauffement sous 1,5–2 °C.
              </li>
              <li>
                <strong>Équivalences ADEME :</strong> voiture thermique moyenne (193 g CO₂/km), vol
                commercial Paris ↔ New York A/R classe éco (~1,75 t CO₂eq), TGV Paris ↔ Marseille
                (~2,4 kg CO₂eq), absorption d’un arbre mature (~25 kg CO₂/an).
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
            <div className="flex items-center gap-2 font-semibold text-amber-300 mb-1.5">
              <Info className="h-4 w-4" />
              3. Distinction entre trajets animés et totaux ADS-B réels (2022–2026)
            </div>
            <p className="text-xs text-slate-300/90">
              JetTrace propose deux niveaux de lecture transparents, commutables directement dans le
              bandeau sous la carte :
            </p>
            <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-slate-300/90">
              <li>
                <strong>Total annuel ADS-B (mode par défaut) :</strong> reprend les volumes annuels
                recensés par les observatoires publics (<em>JetSpy</em>, <em>ClimateJets</em>,{' '}
                <em>MyClimate</em>, <em>Yard</em>, <em>ADS-B Exchange</em>) — par exemple ~98 vols
                pour le Falcon 7X de Taylor Swift en 2024 ou ~116 vols pour le Boeing 767 de Drake.
                À noter que les transpondeurs suivent l’appareil (qui peut parfois être prêté ou
                repositionné à vide) et que certains déplacements affrétés restent masqués (FAA
                LADD/PIA).
              </li>
              <li>
                <strong>Trajets animés sur la carte :</strong> échantillon documenté des grands
                déplacements publics (tournées, événements majeurs, hubs réguliers) pour offrir une
                visualisation lisible sur la carte.
              </li>
              <li>
                <strong>Import CSV / JSON complet :</strong> vous pouvez importer vos propres exports
                complets (<em>ClimateJets</em>, <em>OpenSky</em>, tableur) pour animer et analyser
                des centaines de vols exacts.
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
          >
            J’ai compris
          </button>
        </div>
      </div>
    </div>
  );
};
