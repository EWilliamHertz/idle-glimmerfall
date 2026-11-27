import React, { useState } from 'react';
import { Flame, Globe, Scroll, Shield, Swords, Zap } from 'lucide-react';
import { FLASHES_BY_ID, RITES_BY_ID } from '../game/catalog/loadout';
import { MATERIALS_META } from '../game/catalog/skills';
import { WORLD_ZONES, WORLD_ZONES_BY_ID } from '../game/catalog/worldAtlas';
import { computeSquadModifiers, computeSquadPowerRating } from '../game/math';
import type { GameState } from '../types/game';
import { FACTION_EMBLEMS } from '../utils/blobAssets';
import { FACTION_BADGE_CLASSES, formatNumber } from '../utils/format';
import { BattleCanvas } from './BattleCanvas';

interface BattleTabProps {
  state: GameState;
  onClaimAnomaly: () => void;
  onSelectZone: (zoneId: string) => void;
}

export const BattleTab: React.FC<BattleTabProps> = ({
  state,
  onClaimAnomaly,
  onSelectZone,
}) => {
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const mods = computeSquadModifiers(state);
  const power = computeSquadPowerRating(state);
  const activeRite = state.equippedRiteId ? RITES_BY_ID[state.equippedRiteId] : null;
  const activeFlash = state.equippedFlashId ? FLASHES_BY_ID[state.equippedFlashId] : null;
  const curZone = WORLD_ZONES_BY_ID[state.currentZoneId] ?? WORLD_ZONES[0];

  const filteredZones = WORLD_ZONES.filter(
    (z) => tierFilter === 'ALL' || z.tier === tierFilter
  );

  return (
    <div className="space-y-3 pb-4">
      {/* Living Parallax Canvas Battlefield */}
      <BattleCanvas state={state} onClaimAnomaly={onClaimAnomaly} />

      {/* Live Faction Mechanics & Rite/Flash Tactical Readout */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {/* Solari Solar Charge -> Zenith State */}
        <div className="rounded-xl bg-nexus-card border border-amber-400/25 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-amber-300 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" /> Solar Charge
            </span>
            <span className="font-mono text-amber-200">
              {state.zenithRemainingMs > 0 ? 'ZENITH!' : `${state.solarCharge}/100`}
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden mt-1.5">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-150"
              style={{
                width: `${state.zenithRemainingMs > 0 ? 100 : state.solarCharge}%`,
              }}
            />
          </div>
          <div className="text-[10px] text-slate-400 mt-1 truncate">
            +{mods.zenithDamageBonusPct}% DMG & Nexus Heal at 100
          </div>
        </div>

        {/* Umbri Void Harvest + Crit */}
        <div className="rounded-xl bg-nexus-card border border-purple-400/25 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-purple-300 flex items-center gap-1">
              <Swords className="w-3.5 h-3.5" /> Void Harvest
            </span>
            <span className="font-mono text-purple-200">{state.voidHarvestStacks}/25</span>
          </div>
          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden mt-1.5">
            <div
              className="h-full bg-gradient-to-r from-purple-600 to-fuchsia-400 transition-all"
              style={{ width: `${(state.voidHarvestStacks / 25) * 100}%` }}
            />
          </div>
          <div className="text-[10px] text-slate-400 mt-1 truncate">
            Lethal +{Math.round(mods.lethalExecuteBonusPct)}% · Lifesteal {Math.round(mods.lifestealPct)}%
          </div>
        </div>

        {/* Equipped Rite Ultimate */}
        <div className="rounded-xl bg-nexus-card border border-cyan-400/25 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-cyan-300 truncate">
              ✦ {activeRite?.name ?? 'No Rite'}
            </span>
            <span className="font-mono text-[10px] text-cyan-200">
              {state.riteCooldownRemainingMs > 0
                ? `${(state.riteCooldownRemainingMs / 1000).toFixed(1)}s`
                : 'READY'}
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden mt-1.5">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-indigo-400 transition-all duration-100"
              style={{
                width: activeRite
                  ? `${Math.max(
                      0,
                      100 -
                        (state.riteCooldownRemainingMs /
                          Math.max(1, activeRite.cooldownMs * mods.riteCooldownMultiplier)) *
                          100
                    )}%`
                  : '0%',
              }}
            />
          </div>
          <div className="text-[10px] text-slate-400 mt-1 truncate">
            Spell Echo: {Math.round(mods.spellEchoChancePct)}% · Overwhelm: {Math.round(mods.overwhelmCarryPct)}%
          </div>
        </div>

        {/* Equipped Flash Reaction */}
        <div className="rounded-xl bg-nexus-card border border-emerald-400/25 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-emerald-300 truncate flex items-center gap-1">
              <Zap className="w-3 h-3 shrink-0" /> {activeFlash?.name ?? 'No Flash'}
            </span>
            <span className="font-mono text-[10px] text-emerald-200">
              {state.flashCooldownRemainingMs > 0
                ? `${(state.flashCooldownRemainingMs / 1000).toFixed(1)}s`
                : 'ARMED'}
            </span>
          </div>
          <div className="text-[10px] text-slate-300 mt-1.5 truncate">
            Power Rating: <strong className="font-mono text-white">{formatNumber(power)}</strong>
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5 truncate">
            Guard Mitigation: {Math.round(mods.guardMitigationPct)}%
          </div>
        </div>
      </div>

      {/* Canonical 24-Zone World Atlas Browser */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-cyan-400" />
            <h2 className="font-display font-bold text-sm text-slate-100">
              Canonical World Atlas ({WORLD_ZONES.length} Zones)
            </h2>
          </div>

          <div className="flex flex-wrap gap-1">
            {[
              { id: 'ALL', label: 'All (24)' },
              { id: 'Hub', label: 'Hub' },
              { id: 'Tier I — Faction Bastion', label: 'Tier I' },
              { id: 'Tier II — Wild Frontier', label: 'Tier II' },
              { id: 'Tier III — Endgame Realm', label: 'Tier III' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTierFilter(tab.id)}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition ${
                  tierFilter === tab.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Active Zone Lore Strip */}
        <div className="mb-2.5 p-2 rounded-xl bg-slate-950/70 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
          <p className="text-slate-300 italic leading-snug">{curZone.lore}</p>
          <span className="shrink-0 px-2 py-0.5 rounded-lg bg-slate-900 border border-white/10 text-[11px] text-cyan-200 font-mono">
            Drops: {MATERIALS_META[curZone.materialDrop]?.name}
          </span>
        </div>

        {/* Scrollable Zone Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
          {filteredZones.map((z) => {
            const isActive = z.id === state.currentZoneId && !state.activeKeystone;
            const isCleared = state.clearedZones.includes(z.id);
            return (
              <button
                key={z.id}
                type="button"
                onClick={() => onSelectZone(z.id)}
                className={`text-left p-2.5 rounded-xl border transition flex items-center justify-between gap-2 ${
                  isActive
                    ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_14px_rgba(6,182,212,0.22)]'
                    : 'bg-nexus-card/90 hover:bg-slate-800/80 border-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <img
                      src={FACTION_EMBLEMS[z.faction].png}
                      alt={z.faction}
                      className="w-3.5 h-3.5 object-contain shrink-0"
                    />
                    <span className="font-semibold text-xs text-slate-100 truncate">
                      {z.index + 1}. {z.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                    <span className={`px-1.5 py-0.2 rounded border ${FACTION_BADGE_CLASSES[z.faction]}`}>
                      Lv.{z.recommendedLevel}+
                    </span>
                    <span className="truncate">Boss: {z.bossName}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  {isActive ? (
                    <span className="px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 font-bold text-[10px]">
                      ACTIVE
                    </span>
                  ) : isCleared ? (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-semibold">
                      Cleared
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-amber-300">
                      +{formatNumber(z.glimmerBaseReward)}G
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Tactical Combat Log */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3">
        <div className="flex items-center justify-between mb-1.5">
          <h3 className="font-display font-bold text-xs text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Scroll className="w-3.5 h-3.5 text-amber-400" /> Tactical Chronicle
          </h3>
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Shield className="w-3 h-3 text-cyan-400" /> Auto-Battle 100ms Deterministic Engine
          </span>
        </div>
        <div className="space-y-1 max-h-28 overflow-y-auto font-mono text-[11px]">
          {[...state.combatLog].reverse().map((entry) => {
            const toneClass =
              entry.tone === 'zenith'
                ? 'text-amber-300'
                : entry.tone === 'echo'
                  ? 'text-cyan-300'
                  : entry.tone === 'loot'
                    ? 'text-emerald-300'
                    : entry.tone === 'rite'
                      ? 'text-purple-300'
                      : entry.tone === 'boss'
                        ? 'text-rose-300'
                        : 'text-slate-300';
            return (
              <div key={entry.id} className={`leading-snug ${toneClass}`}>
                {entry.text}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
