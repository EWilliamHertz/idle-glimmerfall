import React, { useState } from 'react';
import {
  Award,
  Feather,
  Hammer,
  Lock,
  Pickaxe,
  Play,
  ScrollText,
  Sparkles,
  Square,
  Sun,
  Swords,
  Zap,
} from 'lucide-react';
import { MATERIALS_META, MOON_OWL_FAMILIAR, SKILLS } from '../game/catalog/skills';
import {
  computeSquadModifiers,
  moonOwlUpgradeCost,
  skillProgressFraction,
} from '../game/math';
import type { GameState, MaterialId, SkillId } from '../types/game';
import { FACTION_EMBLEMS } from '../utils/blobAssets';
import { FACTION_BADGE_CLASSES, formatNumber } from '../utils/format';
import { GlimmerCrystalIcon } from './GlimmerCrystalIcon';

interface SkillsTabProps {
  state: GameState;
  onStartSkillAction: (skillId: SkillId, actionId: string) => void;
  onStopSkillAction: () => void;
  onUpgradeMoonOwl: () => void;
}

const SKILL_ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Pickaxe,
  Sparkles,
  Hammer,
  ScrollText,
  Zap,
  Sun,
  Swords,
};

export const SkillsTab: React.FC<SkillsTabProps> = ({
  state,
  onStartSkillAction,
  onStopSkillAction,
  onUpgradeMoonOwl,
}) => {
  const [selectedSkillId, setSelectedSkillId] = useState<SkillId>(
    state.activeSkill?.skillId ?? 'resonance_extraction'
  );

  const mods = computeSquadModifiers(state);
  const selectedSkill = SKILLS.find((s) => s.id === selectedSkillId) ?? SKILLS[0];
  const selectedProg = skillProgressFraction(state.skills[selectedSkill.id].xp);
  const totalSkillLevels = Object.values(state.skills).reduce((acc, s) => acc + s.level, 0);
  const owlCost = moonOwlUpgradeCost(state.moonOwlLevel);

  return (
    <div className="space-y-3 pb-4">
      {/* Top Banner: Total Skill Mastery + Canonical Moon Owl XP Familiar */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500/25 via-indigo-900/50 to-amber-500/25 border border-cyan-400/40 flex items-center justify-center shrink-0">
            <Feather className="w-6 h-6 text-cyan-200" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display font-bold text-sm text-white">
                {MOON_OWL_FAMILIAR.name} · {MOON_OWL_FAMILIAR.title}
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-mono text-[10px] font-bold">
                Total Skill Lv. {totalSkillLevels} / 693
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Rank {state.moonOwlLevel}/10 · Global Skill XP Multiplier:{' '}
              <strong className="text-amber-300 font-mono">
                x{mods.skillXpMultiplier.toFixed(2)}
              </strong>{' '}
              (+{state.moonOwlLevel * MOON_OWL_FAMILIAR.xpBonusPerLevelPct}% from Moon Owl)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onUpgradeMoonOwl}
          disabled={state.moonOwlLevel >= 10 || state.glimmer < owlCost}
          className={`shrink-0 px-3 py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition ${
            state.moonOwlLevel >= 10
              ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 cursor-default'
              : state.glimmer >= owlCost
                ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-white hover:brightness-110 shadow'
                : 'bg-slate-900 border border-white/10 text-slate-500 cursor-not-allowed'
          }`}
        >
          <Feather className="w-3.5 h-3.5" />
          {state.moonOwlLevel >= 10 ? (
            <span>Moon Owl Maxed (Lv.10)</span>
          ) : (
            <>
              <span>{state.moonOwlLevel === 0 ? 'Bond Moon Owl' : 'Ascend Moon Owl'}</span>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-950/40 font-mono text-[11px]">
                <GlimmerCrystalIcon size={11} /> {formatNumber(owlCost)}
              </span>
            </>
          )}
        </button>
      </section>

      {/* Compact Harvested Materials Belt */}
      <section className="rounded-xl bg-nexus-panel/80 border border-nexus-border p-2.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
          Sanctuary Crafting Vault
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(MATERIALS_META) as MaterialId[]).map((matId) => {
            const meta = MATERIALS_META[matId];
            const qty = state.materials[matId] ?? 0;
            return (
              <div
                key={matId}
                className="px-2 py-1 rounded-lg bg-slate-950/85 border border-white/10 text-[11px] flex items-center gap-1.5"
                title={meta.description}
              >
                <img
                  src={FACTION_EMBLEMS[meta.faction].png}
                  alt={meta.faction}
                  className="w-3 h-3 object-contain"
                />
                <span className="text-slate-300">{meta.name}:</span>
                <span className="font-mono font-bold text-cyan-200">{formatNumber(qty)}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7 Canonical Skills Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {SKILLS.map((skill) => {
          const IconComp = SKILL_ICON_MAP[skill.iconName] ?? Sparkles;
          const prog = skillProgressFraction(state.skills[skill.id].xp);
          const isSelected = skill.id === selectedSkill.id;
          const isTraining = state.activeSkill?.skillId === skill.id;
          const hasCape = prog.level >= 99;

          return (
            <button
              key={skill.id}
              type="button"
              onClick={() => setSelectedSkillId(skill.id)}
              className={`p-2.5 rounded-xl border text-left transition relative ${
                isSelected
                  ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.2)]'
                  : 'bg-nexus-card hover:bg-slate-800/80 border-white/10'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <IconComp
                  className={`w-4 h-4 ${isTraining ? 'text-amber-300 animate-pulse' : 'text-cyan-300'}`}
                />
                <span className="font-mono font-bold text-xs text-white">Lv.{prog.level}/99</span>
              </div>
              <div className="font-semibold text-[11px] text-slate-100 truncate">{skill.name}</div>
              <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden mt-1.5">
                <div
                  className={`h-full transition-all ${
                    hasCape ? 'bg-amber-400' : 'bg-gradient-to-r from-cyan-500 to-emerald-400'
                  }`}
                  style={{ width: `${prog.pct}%` }}
                />
              </div>
              {isTraining && (
                <span className="mt-1 inline-block text-[9px] font-mono font-bold text-amber-300">
                  ● TRAINING
                </span>
              )}
              {hasCape && (
                <span className="mt-1 inline-block text-[9px] font-mono font-bold text-amber-300">
                  ★ SKILLCAPE
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Skill Deep Panel + Mastery Skillcape + Actions */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-bold text-base text-white">{selectedSkill.name}</h3>
              <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${FACTION_BADGE_CLASSES[selectedSkill.factionAffinity]}`}>
                Lv. {selectedProg.level} / 99
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">{selectedSkill.description}</p>
            <p className="text-[11px] text-cyan-300 mt-1">
              Passive Bonus: {selectedSkill.passivePerLevelDesc}
            </p>
          </div>

          <div className="sm:text-right shrink-0">
            <div className="text-xs font-mono text-slate-300">
              Total XP: <strong className="text-white">{formatNumber(state.skills[selectedSkill.id].xp)}</strong>
            </div>
            {selectedProg.level < 99 && (
              <div className="text-[11px] font-mono text-slate-400">
                Next Lv: {formatNumber(selectedProg.currentIntoLevel)} /{' '}
                {formatNumber(selectedProg.neededForNext)} XP
              </div>
            )}
          </div>
        </div>

        {/* Canonical Lv. 99 Mastery Skillcape Card */}
        <div
          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
            selectedProg.level >= 99
              ? 'bg-amber-500/20 border-amber-400 text-amber-100'
              : 'bg-slate-950/60 border-white/10 text-slate-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Award
              className={`w-5 h-5 shrink-0 ${
                selectedProg.level >= 99 ? 'text-amber-300' : 'text-slate-500'
              }`}
            />
            <div>
              <div className="text-xs font-bold">{selectedSkill.skillcapeName}</div>
              <div className="text-[11px] text-slate-300">{selectedSkill.skillcapePerk}</div>
            </div>
          </div>
          <span className="shrink-0 px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-slate-900 border border-white/10">
            {selectedProg.level >= 99 ? 'EQUIPPED' : 'UNLOCK AT LV.99'}
          </span>
        </div>

        {/* Skill Actions List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {selectedSkill.actions.map((act) => {
            const unlocked = selectedProg.level >= act.reqLevel;
            const isActive =
              state.activeSkill?.skillId === selectedSkill.id &&
              state.activeSkill?.actionId === act.id;
            const activePct = isActive
              ? Math.min(100, ((state.activeSkill?.progressMs ?? 0) / act.durationMs) * 100)
              : 0;

            return (
              <div
                key={act.id}
                className={`p-3 rounded-xl border transition flex flex-col justify-between gap-2 ${
                  isActive
                    ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.18)]'
                    : unlocked
                      ? 'bg-nexus-card border-white/10'
                      : 'bg-slate-950/50 border-white/5 opacity-60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs sm:text-sm text-white">{act.name}</span>
                    <span className="font-mono text-[10px] text-cyan-200">
                      {(act.durationMs / 1000).toFixed(1)}s · +{Math.round(act.xpReward * mods.skillXpMultiplier)} XP
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1 leading-snug">{act.description}</p>

                  {/* Inputs & Outputs */}
                  <div className="flex flex-wrap gap-1.5 mt-2 text-[10px] font-mono">
                    {act.inputs &&
                      Object.entries(act.inputs).map(([m, q]) => (
                        <span
                          key={`in-${m}`}
                          className="px-1.5 py-0.5 rounded bg-rose-950/60 border border-rose-400/30 text-rose-200"
                        >
                          -{q} {MATERIALS_META[m as MaterialId]?.name}
                        </span>
                      ))}
                    {act.outputs &&
                      Object.entries(act.outputs).map(([m, q]) => (
                        <span
                          key={`out-${m}`}
                          className="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-400/30 text-emerald-200"
                        >
                          +{q} {MATERIALS_META[m as MaterialId]?.name}
                        </span>
                      ))}
                    {act.glimmerReward && (
                      <span className="px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-400/30 text-cyan-200">
                        +{Math.round(act.glimmerReward * mods.glimmerMultiplier)} Glimmer
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  {isActive && (
                    <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden mb-2">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-all duration-100"
                        style={{ width: `${activePct}%` }}
                      />
                    </div>
                  )}

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() =>
                        isActive ? onStopSkillAction() : onStartSkillAction(selectedSkill.id, act.id)
                      }
                      className={`w-full py-1.5 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition ${
                        isActive
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-100'
                      }`}
                    >
                      {isActive ? (
                        <>
                          <Square className="w-3 h-3 fill-current" /> Stop Action
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" /> Start Idle Loop
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="py-1.5 px-3 rounded-lg bg-slate-900 text-slate-400 text-xs flex items-center justify-center gap-1">
                      <Lock className="w-3 h-3" /> Requires {selectedSkill.name} Lv.{act.reqLevel}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
