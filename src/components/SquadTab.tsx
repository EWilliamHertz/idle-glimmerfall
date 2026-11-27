import React, { useState } from 'react';
import { Lock, Plus, Shield, Sparkles, Star, Swords, Zap } from 'lucide-react';
import { ENTITIES, ENTITIES_BY_ID } from '../game/catalog/entities';
import { FACTIONS, FACTION_ORDER } from '../game/catalog/factions';
import { FLASHES, RELICS, RITES } from '../game/catalog/loadout';
import { MATERIALS_META } from '../game/catalog/skills';
import {
  computeEntityCombatStats,
  computeSquadModifiers,
  entityUpgradeCost,
  unlockedSquadSlotCount,
} from '../game/math';
import type { FactionId, GameState, MaterialId } from '../types/game';
import { FACTION_EMBLEMS } from '../utils/blobAssets';
import { FACTION_BADGE_CLASSES, formatNumber } from '../utils/format';
import { GlimmerCrystalIcon } from './GlimmerCrystalIcon';
import { UnitPortrait } from './UnitPortrait';

interface SquadTabProps {
  state: GameState;
  onSummonChampion: () => void;
  onUpgradeEntity: (entityId: string) => void;
  onAssignSlot: (slotIndex: number, entityId: string | null) => void;
  onEquipRelic: (slot: 0 | 1 | 'sanctuary', relicId: string | null) => void;
  onCraftRelic: (relicId: string) => void;
  onEquipRite: (riteId: string) => void;
  onEquipFlash: (flashId: string) => void;
}

export const SquadTab: React.FC<SquadTabProps> = ({
  state,
  onSummonChampion,
  onUpgradeEntity,
  onAssignSlot,
  onEquipRelic,
  onCraftRelic,
  onEquipRite,
  onEquipFlash,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<number>(1);
  const [subView, setSubView] = useState<'entities' | 'relics' | 'spells'>('entities');
  const [factionFilter, setFactionFilter] = useState<FactionId | 'ALL'>('ALL');

  const mods = computeSquadModifiers(state);
  const slotLimit = unlockedSquadSlotCount(state.skills.combat_mastery.level);
  const canAffordSummon = state.glimmer >= 90;

  return (
    <div className="space-y-3 pb-4">
      {/* 4-Slot Squad Formation Deck */}
      <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div>
            <h2 className="font-display font-bold text-sm text-slate-100 flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-amber-400" /> Active Vanguard Formation
            </h2>
            <p className="text-[11px] text-slate-400">
              Tap a slot below, then tap an owned Champion to deploy. Slot 1 is your Frontline Guard.
            </p>
          </div>

          {/* Awakening Summon Altar Button */}
          <button
            type="button"
            onClick={onSummonChampion}
            disabled={!canAffordSummon}
            className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition shadow-md ${
              canAffordSummon
                ? 'bg-gradient-to-r from-cyan-500 to-amber-400 text-slate-950 hover:brightness-110'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Awakening Summon</span>
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-950/30 font-mono text-[11px]">
              <GlimmerCrystalIcon size={12} /> 90
            </span>
          </button>
        </div>

        {/* 4 Squad Slots */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[0, 1, 2, 3].map((slotIdx) => {
            const unlocked = slotIdx < slotLimit;
            const entityId = state.squadSlots[slotIdx];
            const def = entityId ? ENTITIES_BY_ID[entityId] : null;
            const owned = entityId ? state.ownedEntities[entityId] : undefined;
            const stats = def ? computeEntityCombatStats(def, owned, mods) : null;
            const isSelected = selectedSlot === slotIdx && unlocked;

            if (!unlocked) {
              const reqLvl = slotIdx === 2 ? 4 : 10;
              return (
                <div
                  key={slotIdx}
                  className="p-3 rounded-xl bg-slate-950/60 border border-dashed border-white/10 flex flex-col items-center justify-center text-center min-h-[104px]"
                >
                  <Lock className="w-4 h-4 text-slate-500 mb-1" />
                  <span className="text-[11px] font-semibold text-slate-400">
                    Slot {slotIdx + 1} Locked
                  </span>
                  <span className="text-[10px] text-amber-300/80 mt-0.5">
                    Combat Mastery Lv.{reqLvl}
                  </span>
                </div>
              );
            }

            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => setSelectedSlot(slotIdx)}
                className={`p-2.5 rounded-xl border text-left transition relative min-h-[104px] flex flex-col justify-between ${
                  isSelected
                    ? 'bg-cyan-500/15 border-cyan-400 ring-1 ring-cyan-400/40'
                    : 'bg-nexus-card hover:bg-slate-800/80 border-white/10'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] mb-1.5">
                  <span
                    className={`font-bold uppercase tracking-wider ${
                      slotIdx === 0 ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    {slotIdx === 0 ? '🛡️ Frontline Guard' : `⚔️ Vanguard ${slotIdx}`}
                  </span>
                  {isSelected && (
                    <span className="px-1.5 rounded bg-cyan-400 text-slate-950 font-bold text-[9px]">
                      EDITING
                    </span>
                  )}
                </div>

                {def && owned && stats ? (
                  <div className="flex items-center gap-2">
                    <UnitPortrait
                      name={def.name}
                      awkCode={def.awkCode}
                      faction={def.faction}
                      rarity={def.rarity}
                      sizeClass="w-12 h-12"
                      showRarityBadge
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-white truncate">{def.name}</div>
                      <div className="text-[10px] text-amber-300 flex items-center gap-1">
                        <span>Lv.{owned.level}</span>
                        <span>· {'★'.repeat(owned.stars)}</span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-300">
                        {stats.atk} ATK · {stats.maxHp} HP
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-slate-400 py-2">
                    <div className="w-10 h-10 rounded-xl border border-dashed border-cyan-400/40 flex items-center justify-center">
                      <Plus className="w-4 h-4 text-cyan-300" />
                    </div>
                    <span className="text-xs">Empty — Tap Champion below</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Active 2-Piece / 4-Piece Faction Synergies & Cross-Faction Resonance */}
        <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {FACTION_ORDER.map((fId) => {
              const count = mods.factionCounts[fId];
              const fDef = FACTIONS[fId];
              const activeTier = count >= 4 ? '4pc' : count >= 2 ? '2pc' : null;
              return (
                <div
                  key={fId}
                  className={`px-2 py-1 rounded-lg border text-[11px] flex items-center gap-1.5 ${
                    activeTier
                      ? FACTION_BADGE_CLASSES[fId]
                      : 'bg-slate-950/60 border-white/10 text-slate-400'
                  }`}
                >
                  <img src={FACTION_EMBLEMS[fId].png} alt={fId} className="w-3.5 h-3.5 object-contain" />
                  <span className="font-semibold">
                    {fDef.name} ({count}/4)
                  </span>
                  {activeTier && (
                    <span className="px-1 rounded bg-white/15 font-mono text-[10px] font-bold">
                      {activeTier} ACTIVE
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Detailed Active Synergy Descriptions */}
          {FACTION_ORDER.map((fId) => {
            const count = mods.factionCounts[fId];
            if (count < 2) return null;
            const syn = count >= 4 ? FACTIONS[fId].synergy4Piece : FACTIONS[fId].synergy2Piece;
            return (
              <div
                key={`desc-${fId}`}
                className="text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-950/75 border border-white/10 text-slate-200"
              >
                <strong style={{ color: FACTIONS[fId].primaryHex }}>{syn.label}:</strong>{' '}
                {syn.description}
              </div>
            );
          })}

          {mods.activeCrossSynergy && (
            <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500/15 to-amber-500/15 border border-cyan-400/35 text-cyan-100">
              <strong>✦ Cross-Faction Resonance [{mods.activeCrossSynergy.name}]:</strong>{' '}
              {mods.activeCrossSynergy.description}
            </div>
          )}
        </div>
      </section>

      {/* Sub-Navigation: Champions Roster | Relics & Forging | Rites & Flashes */}
      <div className="flex gap-1.5 bg-nexus-panel p-1.5 rounded-xl border border-nexus-border">
        {[
          { id: 'entities', label: `Champions (${Object.keys(state.ownedEntities).length}/${ENTITIES.length})` },
          { id: 'relics', label: `Relics (${Object.keys(state.ownedRelics).length}/${RELICS.length})` },
          { id: 'spells', label: 'Rites & Flashes' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubView(t.id as typeof subView)}
            className={`flex-1 py-1.5 px-2 rounded-lg font-semibold text-xs transition ${
              subView === t.id
                ? 'bg-cyan-500 text-slate-950 shadow'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SUBVIEW 1: CHAMPIONS ROSTER */}
      {subView === 'entities' && (
        <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-semibold text-slate-300">
              Assigning to <strong className="text-cyan-300">Slot {selectedSlot + 1}</strong>
            </span>
            <div className="flex gap-1">
              {(['ALL', ...FACTION_ORDER] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFactionFilter(f)}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition ${
                    factionFilter === f
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-900 text-slate-400 border border-white/10'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {ENTITIES.filter((e) => factionFilter === 'ALL' || e.faction === factionFilter).map(
              (ent) => {
                const owned = state.ownedEntities[ent.id];
                const isSlottedIdx = state.squadSlots.indexOf(ent.id);
                const stats = computeEntityCombatStats(ent, owned, mods);
                const upgCost = owned ? entityUpgradeCost(owned.level) : 0;

                return (
                  <div
                    key={ent.id}
                    className={`rounded-xl p-2.5 border transition flex flex-col justify-between gap-2 ${
                      owned
                        ? 'bg-nexus-card border-white/15'
                        : 'bg-slate-950/50 border-white/5 opacity-65'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <UnitPortrait
                        name={ent.name}
                        awkCode={ent.awkCode}
                        faction={ent.faction}
                        rarity={ent.rarity}
                        sizeClass="w-14 h-14"
                        showRarityBadge
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display font-bold text-xs sm:text-sm text-white truncate">
                            {ent.name}
                          </span>
                          <span className={`px-1.5 py-0.2 rounded border text-[10px] ${FACTION_BADGE_CLASSES[ent.faction]}`}>
                            {ent.rarity}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1 mt-0.5">
                          <span className="text-[10px] text-slate-400">{ent.role}</span>
                          {ent.keywords.map((kw) => (
                            <span
                              key={kw}
                              className="px-1.5 rounded bg-slate-900 border border-white/15 text-[9px] font-mono text-cyan-200"
                            >
                              {kw}
                            </span>
                          ))}
                        </div>
                        <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                          <strong className="text-amber-200">{ent.signatureTitle}:</strong>{' '}
                          {ent.signatureDesc}
                        </p>
                      </div>
                    </div>

                    {owned ? (
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                        <div className="text-[11px] font-mono text-slate-300 flex items-center gap-2">
                          <span className="text-amber-300 font-bold">
                            Lv.{owned.level} <Star className="w-3 h-3 inline -mt-0.5 fill-amber-400 text-amber-400" />
                            {owned.stars}
                          </span>
                          <span>{stats.atk} ATK</span>
                          <span>{stats.maxHp} HP</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpgradeEntity(ent.id)}
                            disabled={state.glimmer < upgCost}
                            className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition ${
                              state.glimmer >= upgCost
                                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200'
                                : 'bg-slate-900 text-slate-500 border border-white/5 cursor-not-allowed'
                            }`}
                          >
                            <span>Lv+</span>
                            <span className="font-mono">{formatNumber(upgCost)}G</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onAssignSlot(selectedSlot, ent.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                              isSlottedIdx === selectedSlot
                                ? 'bg-cyan-400 text-slate-950'
                                : isSlottedIdx >= 0
                                  ? 'bg-slate-800 text-cyan-300 border border-cyan-400/40'
                                  : 'bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-400/40'
                            }`}
                          >
                            {isSlottedIdx >= 0 ? `Slot ${isSlottedIdx + 1}` : `Deploy S${selectedSlot + 1}`}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-400 italic pt-1 border-t border-white/5">
                        Unlock: {ent.unlockHint}
                      </div>
                    )}
                  </div>
                );
              }
            )}
          </div>
        </section>
      )}

      {/* SUBVIEW 2: RELICS & SOCKET FORGING */}
      {subView === 'relics' && (
        <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3 space-y-3">
          {/* Active Relic Sockets */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {([0, 1, 'sanctuary'] as const).map((slotKey, i) => {
              const relicId =
                slotKey === 'sanctuary' ? state.sanctuaryRelicId : state.equippedRelics[slotKey];
              const def = relicId ? RELICS.find((r) => r.id === relicId) : null;
              return (
                <div
                  key={String(slotKey)}
                  className="p-2.5 rounded-xl bg-nexus-card border border-amber-400/30 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {def ? (
                      <UnitPortrait
                        name={def.name}
                        awkCode={def.awkCode}
                        faction={def.faction}
                        sizeClass="w-11 h-11"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-slate-900 border border-dashed border-white/20 flex items-center justify-center">
                        <Shield className="w-4 h-4 text-slate-500" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase text-amber-300">
                        {slotKey === 'sanctuary' ? '🏛️ Sanctuary Altar' : `💍 Squad Relic ${i + 1}`}
                      </div>
                      <div className="text-xs font-semibold text-white truncate">
                        {def ? `${def.name} (R${state.ownedRelics[def.id] ?? 1})` : 'Empty Socket'}
                      </div>
                    </div>
                  </div>
                  {def && (
                    <button
                      type="button"
                      onClick={() => onEquipRelic(slotKey, null)}
                      className="px-2 py-1 rounded bg-slate-800 text-[10px] text-slate-300 hover:text-white"
                    >
                      Unequip
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* All Canonical Relics */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {RELICS.map((rel) => {
              const rank = state.ownedRelics[rel.id] ?? 0;
              const isEquipped0 = state.equippedRelics[0] === rel.id;
              const isEquipped1 = state.equippedRelics[1] === rel.id;
              const isEquippedSanc = state.sanctuaryRelicId === rel.id;
              const forgeLvlOk = state.skills.relic_forging.level >= (rel.craftSkillLevel ?? 1);

              let canCraft = forgeLvlOk && state.glimmer >= (rel.craftCost?.glimmer ?? 0);
              if (canCraft && rel.craftCost) {
                for (const [m, q] of Object.entries(rel.craftCost)) {
                  if (m === 'glimmer') continue;
                  if ((state.materials[m as MaterialId] ?? 0) < (q ?? 0)) {
                    canCraft = false;
                  }
                }
              }

              return (
                <div
                  key={rel.id}
                  className="p-2.5 rounded-xl bg-nexus-card border border-white/15 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start gap-2.5">
                    <UnitPortrait
                      name={rel.name}
                      awkCode={rel.awkCode}
                      faction={rel.faction}
                      rarity={rel.rarity}
                      sizeClass="w-12 h-12"
                      showRarityBadge
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display font-bold text-xs text-white truncate">
                          {rel.name} {rank > 0 ? `(Rank ${rank})` : ''}
                        </span>
                        <span className="text-[10px] px-1.5 rounded bg-slate-900 border border-white/10 text-amber-200">
                          {rel.slotType}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">{rel.passiveDesc}</p>
                      {rel.craftCost && (
                        <div className="text-[10px] text-slate-400 mt-1 flex flex-wrap gap-1.5">
                          <span>Req Forging Lv.{rel.craftSkillLevel}:</span>
                          {Object.entries(rel.craftCost).map(([k, val]) => (
                            <span key={k} className="px-1 rounded bg-slate-950 text-slate-300 font-mono">
                              {val} {k === 'glimmer' ? 'Glimmer' : MATERIALS_META[k as MaterialId]?.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => onCraftRelic(rel.id)}
                      disabled={!canCraft}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                        canCraft
                          ? 'bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200'
                          : 'bg-slate-900 text-slate-500 border border-white/5 cursor-not-allowed'
                      }`}
                    >
                      {rank > 0 ? 'Reforge +Rank' : 'Forge Relic'}
                    </button>

                    {rank > 0 && (
                      <div className="flex items-center gap-1">
                        {rel.slotType !== 'Sanctuary' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEquipRelic(0, rel.id)}
                              className={`px-2 py-1 rounded text-[10px] font-bold ${
                                isEquipped0
                                  ? 'bg-cyan-400 text-slate-950'
                                  : 'bg-slate-800 text-cyan-200 hover:bg-slate-700'
                              }`}
                            >
                              Slot 1
                            </button>
                            <button
                              type="button"
                              onClick={() => onEquipRelic(1, rel.id)}
                              className={`px-2 py-1 rounded text-[10px] font-bold ${
                                isEquipped1
                                  ? 'bg-cyan-400 text-slate-950'
                                  : 'bg-slate-800 text-cyan-200 hover:bg-slate-700'
                              }`}
                            >
                              Slot 2
                            </button>
                          </>
                        )}
                        {rel.slotType === 'Sanctuary' && (
                          <button
                            type="button"
                            onClick={() => onEquipRelic('sanctuary', rel.id)}
                            className={`px-2.5 py-1 rounded text-[10px] font-bold ${
                              isEquippedSanc
                                ? 'bg-emerald-400 text-slate-950'
                                : 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                            }`}
                          >
                            {isEquippedSanc ? 'Altar Active' : 'Socket Sanctuary'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SUBVIEW 3: RITES (ULTIMATES) & FLASHES (AUTO-REACTIONS) */}
      {subView === 'spells' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* Canonical Rites */}
          <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3 space-y-2">
            <h3 className="font-display font-bold text-sm text-cyan-200 flex items-center gap-1.5">
              ✦ Queued Rite Ultimates (Unlock via Rite-Binding Skill)
            </h3>
            {RITES.map((rite) => {
              const unlocked = state.unlockedRites.includes(rite.id);
              const equipped = state.equippedRiteId === rite.id;
              return (
                <div
                  key={rite.id}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 ${
                    equipped
                      ? 'bg-cyan-500/15 border-cyan-400'
                      : unlocked
                        ? 'bg-nexus-card border-white/10'
                        : 'bg-slate-950/50 border-white/5 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UnitPortrait
                      name={rite.name}
                      awkCode={rite.awkCode}
                      faction={rite.faction}
                      sizeClass="w-11 h-11"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-white flex items-center gap-1.5">
                        <span>{rite.name}</span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {(rite.cooldownMs / 1000).toFixed(1)}s CD
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">{rite.description}</p>
                    </div>
                  </div>
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquipRite(rite.id)}
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold ${
                        equipped
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 text-cyan-200 hover:bg-slate-700'
                      }`}
                    >
                      {equipped ? 'Equipped' : 'Equip'}
                    </button>
                  ) : (
                    <span className="shrink-0 text-[10px] text-amber-300/80 font-mono">
                      Rite-Binding Lv.{rite.unlockSkillLevel}
                    </span>
                  )}
                </div>
              );
            })}
          </section>

          {/* Canonical Flashes */}
          <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3 space-y-2">
            <h3 className="font-display font-bold text-sm text-emerald-200 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-emerald-400" /> Reactive Flashes (Unlock via Flashes Skill)
            </h3>
            {FLASHES.map((fl) => {
              const unlocked = state.unlockedFlashes.includes(fl.id);
              const equipped = state.equippedFlashId === fl.id;
              return (
                <div
                  key={fl.id}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 ${
                    equipped
                      ? 'bg-emerald-500/15 border-emerald-400'
                      : unlocked
                        ? 'bg-nexus-card border-white/10'
                        : 'bg-slate-950/50 border-white/5 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UnitPortrait
                      name={fl.name}
                      awkCode={fl.awkCode}
                      faction={fl.faction}
                      sizeClass="w-11 h-11"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-white flex items-center gap-1.5">
                        <span>{fl.name}</span>
                        <span className="text-[10px] font-mono text-emerald-300">
                          {fl.trigger.replace('on_', 'On ')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">{fl.description}</p>
                    </div>
                  </div>
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquipFlash(fl.id)}
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold ${
                        equipped
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 text-emerald-200 hover:bg-slate-700'
                      }`}
                    >
                      {equipped ? 'Armed' : 'Arm'}
                    </button>
                  ) : (
                    <span className="shrink-0 text-[10px] text-amber-300/80 font-mono">
                      Flashes Lv.{fl.unlockSkillLevel}
                    </span>
                  )}
                </div>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
};
