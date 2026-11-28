import React, { useState } from 'react';
import { Globe, MapPin, PackageOpen, Scroll, Shield, Sparkles, X } from 'lucide-react';
import { FACTION_ORDER } from '../game/catalog/factions';
import { FACTION_ABILITIES } from '../game/catalog/loadout';
import { MATERIALS_META } from '../game/catalog/skills';
import { WORLD_ZONES, WORLD_ZONES_BY_ID } from '../game/catalog/worldAtlas';
import { WAVES_PER_PACK } from '../game/engine';
import { computeSquadModifiers, computeSquadPowerRating } from '../game/math';
import type { FactionId, GameState } from '../types/game';
import { FACTION_EMBLEMS } from '../utils/blobAssets';
import { FACTION_BADGE_CLASSES, formatNumber } from '../utils/format';
import { BattleCanvas } from './BattleCanvas';
import { UnitPortrait } from './UnitPortrait';

interface BattleTabProps {
  state: GameState;
  onClaimAnomaly: () => void;
  onTapEnemy: () => void;
  onCastFactionAbility: (faction: FactionId) => void;
  onSelectZone: (zoneId: string) => void;
  onQuickOpenPack: () => void;
}

export const BattleTab: React.FC<BattleTabProps> = ({
  state,
  onClaimAnomaly,
  onTapEnemy,
  onCastFactionAbility,
  onSelectZone,
  onQuickOpenPack,
}) => {
  const [showAreaModal, setShowAreaModal] = useState(false);
  const [tierFilter, setTierFilter] = useState<string>('ALL');

  const mods = computeSquadModifiers(state);
  const power = computeSquadPowerRating(state);
  const curZone = WORLD_ZONES_BY_ID[state.currentZoneId] ?? WORLD_ZONES[0];

  // Only show 1 Faction Ability per faction that has >=1 Entity in the active Squad
  const activeFactions = FACTION_ORDER.filter((f) => mods.factionCounts[f] > 0);
  const filteredZones = WORLD_ZONES.filter(
    (z) => tierFilter === 'ALL' || z.tier === tierFilter
  );

  return (
    <div className="space-y-2.5 pb-4">
      {/* Living Parallax Canvas Battlefield */}
      <BattleCanvas
        state={state}
        onClaimAnomaly={onClaimAnomaly}
        onTapEnemy={onTapEnemy}
        onOpenAreaModal={() => setShowAreaModal(true)}
        onQuickOpenPack={onQuickOpenPack}
      />

      {/* Active Faction Abilities (1 per Faction present in Squad) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {activeFactions.map((fId) => {
          const ability = FACTION_ABILITIES[fId];
          const cdRem = state.factionAbilityCooldowns[fId] ?? 0;
          const totalCd = Math.max(1, ability.cooldownMs * mods.abilityCooldownMultiplier);
          const ready = cdRem <= 0;
          const pct = ready ? 100 : Math.max(0, Math.min(100, 100 - (cdRem / totalCd) * 100));

          return (
            <button
              key={fId}
              type="button"
              onClick={() => onCastFactionAbility(fId)}
              className={`p-2 rounded-xl border text-left transition flex items-center gap-2.5 ${
                ready
                  ? 'bg-gradient-to-r from-slate-900 via-nexus-card to-cyan-950/50 border-cyan-400/60 shadow-[0_0_12px_rgba(6,182,212,0.2)]'
                  : 'bg-nexus-card/90 border-white/10'
              }`}
            >
              <UnitPortrait
                name={ability.name}
                awkCode={ability.awkCode}
                faction={fId}
                sizeClass="w-10 h-10"
                roundedClass="rounded-lg"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 text-xs">
                  <span className="font-display font-bold text-white truncate">
                    {ability.name}
                  </span>
                  <span
                    className={`font-mono text-[10px] font-bold ${
                      ready ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    {ready ? 'READY' : `${(cdRem / 1000).toFixed(1)}s`}
                  </span>
                </div>
                <div className="text-[10px] text-slate-300 truncate">{ability.description}</div>
                <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden mt-1">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-100"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Tactical Chronicle (Combat Log) RIGHT underneath the combat zone */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-2.5">
        <div className="flex items-center justify-between mb-1.5">
          <h3 className="font-display font-bold text-xs text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Scroll className="w-3.5 h-3.5 text-amber-400" /> Tactical Chronicle
          </h3>
          <span className="text-[10px] text-slate-400 flex items-center gap-1 font-mono">
            <Shield className="w-3 h-3 text-cyan-400" /> Power: {formatNumber(power)}
          </span>
        </div>
        <div className="space-y-1 max-h-28 overflow-y-auto font-mono text-[11px]">
          {[...state.combatLog].reverse().map((entry) => {
            const toneClass =
              entry.tone === 'ability'
                ? 'text-amber-300'
                : entry.tone === 'echo'
                  ? 'text-cyan-300'
                  : entry.tone === 'loot'
                    ? 'text-emerald-300'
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

      {/* Compact Action Strip: Switch Area Modal Trigger & Booster Pack CTA */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setShowAreaModal(true)}
          className="p-2.5 rounded-xl bg-nexus-panel hover:bg-slate-800/90 border border-cyan-400/35 flex items-center justify-between gap-2 transition text-left"
        >
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> Switch Area
            </div>
            <div className="text-xs font-semibold text-white truncate mt-0.5">
              {curZone.index + 1}. {curZone.name}
            </div>
          </div>
          <Globe className="w-5 h-5 text-cyan-300 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onQuickOpenPack}
          disabled={state.awakeningPacks <= 0}
          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition text-left ${
            state.awakeningPacks > 0
              ? 'bg-gradient-to-r from-amber-500/25 to-cyan-500/20 border-amber-400 hover:brightness-110 shadow-md'
              : 'bg-nexus-panel border-white/10 opacity-85 cursor-default'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Booster Packs
            </div>
            <div className="text-xs font-semibold text-white truncate mt-0.5">
              {state.awakeningPacks > 0
                ? `Open Pack (${state.awakeningPacks} Ready!)`
                : `Next Pack: ${state.wavesSinceLastPack}/${WAVES_PER_PACK} Waves`}
            </div>
          </div>
          <PackageOpen
            className={`w-5 h-5 shrink-0 ${
              state.awakeningPacks > 0 ? 'text-amber-300 animate-bounce' : 'text-slate-500'
            }`}
          />
        </button>
      </div>

      {/* Pop-Up Modal: Canonical 24-Zone World Atlas Switcher */}
      {showAreaModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowAreaModal(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[86dvh] flex flex-col rounded-2xl bg-nexus-panel border border-cyan-400/40 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-slate-950/60">
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-cyan-400" />
                <div>
                  <h2 className="font-display font-bold text-sm sm:text-base text-white">
                    Canonical World Atlas ({WORLD_ZONES.length} Zones)
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Select any realm to deploy your Squad. Every {WAVES_PER_PACK} waves awards a Booster Pack!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAreaModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tier Filter */}
            <div className="px-4 py-2 border-b border-white/10 flex flex-wrap gap-1.5 bg-slate-950/30">
              {[
                { id: 'ALL', label: 'All (24)' },
                { id: 'Hub', label: 'Sanctuary Hub' },
                { id: 'Tier I — Faction Bastion', label: 'Tier I · Bastions' },
                { id: 'Tier II — Wild Frontier', label: 'Tier II · Frontiers' },
                { id: 'Tier III — Endgame Realm', label: 'Tier III · Endgame' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTierFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    tierFilter === tab.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Zone Grid */}
            <div className="p-3 sm:p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredZones.map((z) => {
                const isActive = z.id === state.currentZoneId && !state.activeKeystone;
                const isCleared = state.clearedZones.includes(z.id);
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => {
                      onSelectZone(z.id);
                      setShowAreaModal(false);
                    }}
                    className={`text-left p-3 rounded-xl border transition flex items-center justify-between gap-2.5 ${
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
                          className="w-4 h-4 object-contain shrink-0"
                        />
                        <span className="font-display font-bold text-xs text-slate-100 truncate">
                          {z.index + 1}. {z.name}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                        <span className={`px-1.5 py-0.2 rounded border ${FACTION_BADGE_CLASSES[z.faction]}`}>
                          Lv.{z.recommendedLevel}+
                        </span>
                        <span className="truncate">Boss: {z.bossName}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        Drops: {MATERIALS_META[z.materialDrop]?.name}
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
          </div>
        </div>
      )}
    </div>
  );
};
