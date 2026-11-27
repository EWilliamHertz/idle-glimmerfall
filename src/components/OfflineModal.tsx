import React from 'react';
import { Clock, Sparkles } from 'lucide-react';
import { MATERIALS_META, SKILLS_BY_ID } from '../game/catalog/skills';
import type { MaterialId, OfflineSummary } from '../types/game';
import { formatDurationCompact, formatNumber } from '../utils/format';
import { GlimmerCrystalIcon } from './GlimmerCrystalIcon';

interface OfflineModalProps {
  summary: OfflineSummary;
  onClose: () => void;
}

export const OfflineModal: React.FC<OfflineModalProps> = ({ summary, onClose }) => {
  const trainedSkill = summary.skillIdTrained ? SKILLS_BY_ID[summary.skillIdTrained] : null;
  const materialEntries = Object.entries(summary.materialsGathered).filter(
    ([, qty]) => (qty ?? 0) > 0
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-nexus-panel border border-cyan-400/40 p-5 shadow-[0_0_40px_rgba(6,182,212,0.3)] space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6 text-cyan-300" />
          </div>
          <div>
            <h2 className="font-display font-extrabold text-base text-white">
              While You Were Across the Rift…
            </h2>
            <p className="text-xs text-slate-400">
              Away {formatDurationCompact(summary.elapsedMs)} · Simulated{' '}
              <strong className="text-cyan-200">{formatDurationCompact(summary.cappedMs)}</strong>{' '}
              (Max Cap {summary.maxCapHours}h)
            </p>
          </div>
        </div>

        <div className="space-y-2 rounded-xl bg-nexus-card border border-white/10 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-300 flex items-center gap-1.5">
              <GlimmerCrystalIcon size={16} /> Glimmer Harvested
            </span>
            <span className="font-mono font-bold text-cyan-200">
              +{formatNumber(summary.glimmerEarned)}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-300">Rift Waves Cleared</span>
            <span className="font-mono font-bold text-amber-300">
              {formatNumber(summary.wavesCleared)} Waves
            </span>
          </div>

          {trainedSkill && summary.skillXpEarned > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-slate-300">{trainedSkill.name} XP</span>
              <span className="font-mono font-bold text-emerald-300">
                +{formatNumber(summary.skillXpEarned)} XP{' '}
                {summary.skillLevelsGained > 0 ? `(+${summary.skillLevelsGained} Lv!)` : ''}
              </span>
            </div>
          )}

          {materialEntries.length > 0 && (
            <div className="pt-2 border-t border-white/10">
              <div className="text-[11px] text-slate-400 mb-1">Materials Gathered:</div>
              <div className="flex flex-wrap gap-1.5">
                {materialEntries.map(([mat, qty]) => (
                  <span
                    key={mat}
                    className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 font-mono text-[10px] text-cyan-200"
                  >
                    +{formatNumber(qty ?? 0)} {MATERIALS_META[mat as MaterialId]?.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {summary.cardsDiscovered.length > 0 && (
            <div className="pt-2 border-t border-white/10">
              <div className="text-[11px] text-amber-300 font-semibold flex items-center gap-1 mb-1">
                <Sparkles className="w-3.5 h-3.5" /> Awakening Cards Discovered:
              </div>
              <div className="space-y-0.5 font-mono text-[11px] text-slate-200">
                {summary.cardsDiscovered.map((c, idx) => (
                  <div key={idx}>• {c}</div>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-amber-400 text-slate-950 font-display font-extrabold text-sm hover:brightness-110 transition"
        >
          Claim Rift Spoils
        </button>
      </div>
    </div>
  );
};
