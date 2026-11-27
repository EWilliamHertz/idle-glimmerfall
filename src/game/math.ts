import { CONSTELLATION_NODES } from './catalog/chapters';
import { ENTITIES_BY_ID } from './catalog/entities';
import { CROSS_FACTION_RESONANCES } from './catalog/factions';
import { RELICS_BY_ID } from './catalog/loadout';
import { MOON_OWL_FAMILIAR } from './catalog/skills';
import { WORLD_ZONES_BY_ID } from './catalog/worldAtlas';
import type {
  CrossFactionSynergy,
  EntityDefinition,
  FactionId,
  GameState,
  OwnedEntityState,
} from '../types/game';

// Precompute authentic OSRS/Melvor 1–99 cumulative XP table
const XP_TABLE: number[] = (() => {
  const table = [0, 0]; // 1-indexed: XP_TABLE[1] = 0
  let points = 0;
  for (let lvl = 1; lvl < 99; lvl++) {
    points += Math.floor(lvl + 300 * Math.pow(2, lvl / 7));
    table[lvl + 1] = Math.floor(points / 4);
  }
  return table;
})();

export function xpForSkillLevel(level: number): number {
  const clamped = Math.max(1, Math.min(99, Math.floor(level)));
  return XP_TABLE[clamped] ?? 0;
}

export function levelFromSkillXp(xp: number): number {
  if (xp <= 0) return 1;
  let low = 1;
  let high = 99;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (XP_TABLE[mid] <= xp) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return low;
}

export function skillProgressFraction(xp: number): {
  level: number;
  currentIntoLevel: number;
  neededForNext: number;
  pct: number;
} {
  const level = levelFromSkillXp(xp);
  if (level >= 99) {
    return { level: 99, currentIntoLevel: 0, neededForNext: 0, pct: 100 };
  }
  const floorXp = xpForSkillLevel(level);
  const nextXp = xpForSkillLevel(level + 1);
  const span = Math.max(1, nextXp - floorXp);
  const into = Math.max(0, xp - floorXp);
  return {
    level,
    currentIntoLevel: into,
    neededForNext: span,
    pct: Math.min(100, (into / span) * 100),
  };
}

export function unlockedSquadSlotCount(combatMasteryLevel: number): number {
  if (combatMasteryLevel >= 10) return 4;
  if (combatMasteryLevel >= 4) return 3;
  return 2; // Slots 0 & 1 open so new players can trigger 2-piece synergy with Herald Lyra!
}

export function entityUpgradeCost(level: number): number {
  return Math.floor(22 * Math.pow(1.24, Math.max(0, level - 1)));
}

export function glimmerNodeUpgradeCost(nodeLevel: number): number {
  return Math.floor(35 * Math.pow(1.32, Math.max(0, nodeLevel - 1)));
}

export function sanctuaryShrineUpgradeCost(shrineLevel: number): number {
  return Math.floor(150 * Math.pow(1.55, Math.max(0, shrineLevel)));
}

export function moonOwlUpgradeCost(owlLevel: number): number {
  return Math.floor(MOON_OWL_FAMILIAR.baseBondCost * Math.pow(1.75, Math.max(0, owlLevel)));
}

export function constellationNextCost(nodeId: string, currentRank: number): number {
  const def = CONSTELLATION_NODES.find((n) => n.id === nodeId);
  if (!def) return 999;
  return def.baseShardCost + currentRank * def.costStep;
}

export interface ComputedSquadModifiers {
  factionCounts: Record<FactionId, number>;
  activeCrossSynergy: CrossFactionSynergy | null;
  synergyAmplifier: number; // From Glimmerweaving
  atkMultiplier: number;
  hpMultiplier: number;
  critBonus: number;
  hastePct: number;
  glimmerMultiplier: number;
  skillXpMultiplier: number;
  guardMitigationPct: number;
  solarChargePerHitBonus: number;
  solarChargeRateMultiplier: number;
  zenithDamageBonusPct: number;
  zenithHealPct: number;
  lethalExecuteBonusPct: number;
  lifestealPct: number;
  overwhelmCarryPct: number;
  thornbarkReflectPct: number;
  squadRegenPctPerSec: number;
  nexusRegenPerSec: number;
  spellEchoChancePct: number;
  riteDamageMultiplier: number;
  riteCooldownMultiplier: number;
  flashCooldownMultiplier: number;
  maxOfflineHours: number;
}

export function computeSquadModifiers(state: GameState): ComputedSquadModifiers {
  const factionCounts: Record<FactionId, number> = {
    Solari: 0,
    Umbri: 0,
    Terra: 0,
    Aether: 0,
  };

  const slotLimit = unlockedSquadSlotCount(state.skills.combat_mastery.level);
  for (let i = 0; i < slotLimit; i++) {
    const entityId = state.squadSlots[i];
    if (entityId && ENTITIES_BY_ID[entityId]) {
      factionCounts[ENTITIES_BY_ID[entityId].faction] += 1;
    }
  }

  // Skill levels & Lv.99 Skillcape checks
  const resLvl = state.skills.resonance_extraction.level;
  const weaveLvl = state.skills.glimmerweaving.level;
  const forgeLvl = state.skills.relic_forging.level;
  const riteBindLvl = state.skills.rite_binding.level;
  const flashLvl = state.skills.flashes.level;
  const ritesLvl = state.skills.rites.level;
  const combatLvl = state.skills.combat_mastery.level;

  const synergyAmplifier =
    1 + weaveLvl * 0.008 + (weaveLvl >= 99 ? 0.25 : 0);

  let atkPct = combatLvl * 1.0 + (combatLvl >= 99 ? 25 : 0);
  let hpPct = combatLvl * 1.0 + (combatLvl >= 99 ? 25 : 0);
  let critPct = combatLvl >= 99 ? 12 : 0;
  let hastePct = 0;
  let glimmerPct =
    resLvl * 1.2 +
    ritesLvl * 0.7 +
    state.sanctuaryShrineLevel * 12 +
    (resLvl >= 99 ? 50 : 0) +
    (ritesLvl >= 99 ? 30 : 0) +
    state.unlockedTitles.length * 4;

  let guardMitigationPct = 15 + (forgeLvl >= 99 ? 20 : 0);
  let solarChargePerHitBonus = 0;
  let solarChargeRatePct = ritesLvl >= 99 ? 25 : 0;
  let zenithDamageBonusPct = 25;
  let zenithHealPct = 15;
  let lethalExecuteBonusPct = 20; // Base Lethal keyword bonus
  let lifestealPct = 0;
  let overwhelmCarryPct = 0;
  let thornbarkReflectPct = 0;
  let squadRegenPctPerSec = 0;
  let nexusRegenPerSec = 0;
  let spellEchoChancePct = flashLvl >= 99 ? 20 : 0;
  let offlineHoursBonus = 0;

  // 1. Solari 2pc / 4pc
  if (factionCounts.Solari >= 4) {
    hpPct += 40 * synergyAmplifier;
    solarChargePerHitBonus += Math.round(12 * synergyAmplifier);
    zenithDamageBonusPct = 40;
    zenithHealPct = 25;
  } else if (factionCounts.Solari >= 2) {
    hpPct += 18 * synergyAmplifier;
    solarChargePerHitBonus += Math.round(6 * synergyAmplifier);
  }

  // 2. Umbri 2pc / 4pc
  if (factionCounts.Umbri >= 4) {
    critPct += 30 * synergyAmplifier;
    lethalExecuteBonusPct += 60 * synergyAmplifier;
    lifestealPct += 15 * synergyAmplifier;
    atkPct += state.voidHarvestStacks * 2;
  } else if (factionCounts.Umbri >= 2) {
    critPct += 15 * synergyAmplifier;
    lethalExecuteBonusPct += 25 * synergyAmplifier;
    lifestealPct += 8 * synergyAmplifier;
  }

  // 3. Terra 2pc / 4pc
  if (factionCounts.Terra >= 4) {
    overwhelmCarryPct += 100;
    thornbarkReflectPct += 45 * synergyAmplifier;
    glimmerPct += 45 * synergyAmplifier;
    squadRegenPctPerSec += 3;
    nexusRegenPerSec += 1.2;
  } else if (factionCounts.Terra >= 2) {
    overwhelmCarryPct += 55;
    thornbarkReflectPct += 20 * synergyAmplifier;
    glimmerPct += 20 * synergyAmplifier;
    squadRegenPctPerSec += 1.2;
  }

  // 4. Aether 2pc / 4pc
  if (factionCounts.Aether >= 4) {
    hastePct += 32 * synergyAmplifier;
    spellEchoChancePct += 45 * synergyAmplifier;
  } else if (factionCounts.Aether >= 2) {
    hastePct += 16 * synergyAmplifier;
    spellEchoChancePct += 22 * synergyAmplifier;
  }

  // Cross-Faction 2+2 Resonance check
  let activeCrossSynergy: CrossFactionSynergy | null = null;
  for (const pair of CROSS_FACTION_RESONANCES) {
    const [f1, f2] = pair.factions;
    if (factionCounts[f1] >= 2 && factionCounts[f2] >= 2) {
      activeCrossSynergy = pair;
      atkPct += (pair.bonuses.atkPct ?? 0) * synergyAmplifier;
      hpPct += (pair.bonuses.hpPct ?? 0) * synergyAmplifier;
      glimmerPct += (pair.bonuses.glimmerPct ?? 0) * synergyAmplifier;
      hastePct += (pair.bonuses.hastePct ?? 0) * synergyAmplifier;
      critPct += (pair.bonuses.critPct ?? 0) * synergyAmplifier;
      nexusRegenPerSec += pair.bonuses.nexusRegenPerSec ?? 0;
      break;
    }
  }

  // Squad passive entity auras (e.g. Rootbound Mystic, Nexus Weaver, Chronomancer Sage, Gaia, Aurora Marshal)
  for (let i = 0; i < slotLimit; i++) {
    const eid = state.squadSlots[i];
    if (!eid) continue;
    if (eid === 'rootbound_mystic') glimmerPct += 10;
    if (eid === 'gaia_world_soul') glimmerPct += 35;
    if (eid === 'astral_cartographer') glimmerPct += 15;
    if (eid === 'nexus_weaver') spellEchoChancePct += 12;
    if (eid === 'chronomancer_sage') {
      hastePct += 15;
      spellEchoChancePct += 15;
    }
    if (eid === 'aurora_marshal') atkPct += 12;
    if (eid === 'forest_warden') squadRegenPctPerSec += 2;
    if (eid === 'ancient_brambleheart') thornbarkReflectPct += 35;
  }

  // Equipped Relics + Sanctuary Relic (scaled by Relic-Forging + Relic Rank)
  const relicForgeScale = 1 + forgeLvl * 0.006 + (forgeLvl >= 99 ? 0.3 : 0);
  const activeRelicIds = [
    state.equippedRelics[0],
    state.equippedRelics[1],
    state.sanctuaryRelicId,
  ].filter((id): id is string => Boolean(id));

  for (const relicId of activeRelicIds) {
    const def = RELICS_BY_ID[relicId];
    if (!def) continue;
    const rank = Math.max(1, state.ownedRelics[relicId] ?? 1);
    const rankScale = relicForgeScale * (1 + (rank - 1) * 0.15);
    atkPct += (def.stats.atkPct ?? 0) * rankScale;
    hpPct += (def.stats.hpPct ?? 0) * rankScale;
    critPct += (def.stats.critPct ?? 0) * rankScale;
    hastePct += (def.stats.hastePct ?? 0) * rankScale;
    glimmerPct += (def.stats.glimmerPct ?? 0) * rankScale;
    guardMitigationPct += (def.stats.guardMitigationPct ?? 0) * rankScale;
    overwhelmCarryPct += (def.stats.overwhelmPct ?? 0) * rankScale;
    lifestealPct += (def.stats.lifestealPct ?? 0) * rankScale;
    spellEchoChancePct += (def.stats.spellEchoPct ?? 0) * rankScale;
    solarChargePerHitBonus += Math.round((def.stats.solarChargeGain ?? 0) * rankScale);
    offlineHoursBonus += def.stats.OfflineHoursBonus ?? 0;
  }

  // Constellation Prestige Nodes
  let skillXpPct = state.moonOwlLevel * MOON_OWL_FAMILIAR.xpBonusPerLevelPct;
  for (const node of CONSTELLATION_NODES) {
    const rank = state.constellationRanks[node.id] ?? 0;
    if (rank <= 0) continue;
    const val = rank * node.effectPerRank;
    switch (node.effectType) {
      case 'global_atk_pct':
        atkPct += val;
        hpPct += val;
        break;
      case 'global_glimmer_pct':
        glimmerPct += val;
        break;
      case 'skill_xp_pct':
        skillXpPct += val;
        break;
      case 'solar_charge_rate':
        solarChargeRatePct += val;
        break;
      case 'overwhelm_trample_pct':
        overwhelmCarryPct += val;
        break;
      case 'spell_echo_pct':
        spellEchoChancePct += val;
        break;
      case 'void_execute_pct':
        lethalExecuteBonusPct += val;
        break;
      case 'starting_glimmer_nodes':
        break;
    }
  }

  const riteDamageMultiplier =
    (1 + riteBindLvl * 0.007 + (riteBindLvl >= 99 ? 0.35 : 0)) * (1 + atkPct / 100);
  const riteCooldownMultiplier =
    Math.max(0.35, (1 - Math.min(0.45, hastePct / 200)) * (riteBindLvl >= 99 ? 0.75 : 1));
  const flashCooldownMultiplier =
    Math.max(0.4, (1 - Math.min(0.4, hastePct / 220)) * (flashLvl >= 99 ? 0.8 : 1));

  // Offline cap: Base 12h + Rites skill scaling (up to +8h) + Sanctuary Shrine (up to +4h) + Relic/Skillcape -> capped cleanly at 24h
  const rawOfflineHours =
    12 +
    ((ritesLvl - 1) / 98) * 8 +
    Math.min(4, state.sanctuaryShrineLevel * 0.8) +
    offlineHoursBonus +
    (ritesLvl >= 99 ? 4 : 0);
  const maxOfflineHours = Math.min(24, Math.round(rawOfflineHours * 10) / 10);

  return {
    factionCounts,
    activeCrossSynergy,
    synergyAmplifier,
    atkMultiplier: 1 + atkPct / 100,
    hpMultiplier: 1 + hpPct / 100,
    critBonus: critPct / 100,
    hastePct,
    glimmerMultiplier: 1 + glimmerPct / 100,
    skillXpMultiplier: 1 + skillXpPct / 100,
    guardMitigationPct: Math.min(75, guardMitigationPct),
    solarChargePerHitBonus,
    solarChargeRateMultiplier: 1 + solarChargeRatePct / 100,
    zenithDamageBonusPct,
    zenithHealPct,
    lethalExecuteBonusPct,
    lifestealPct: Math.min(60, lifestealPct),
    overwhelmCarryPct: Math.min(125, overwhelmCarryPct),
    thornbarkReflectPct,
    squadRegenPctPerSec,
    nexusRegenPerSec,
    spellEchoChancePct: Math.min(75, spellEchoChancePct),
    riteDamageMultiplier,
    riteCooldownMultiplier,
    flashCooldownMultiplier,
    maxOfflineHours,
  };
}

export function computeEntityCombatStats(
  def: EntityDefinition,
  owned: OwnedEntityState | undefined,
  mods: ComputedSquadModifiers
): {
  atk: number;
  maxHp: number;
  attackIntervalMs: number;
  critChance: number;
} {
  const level = owned?.level ?? 1;
  const stars = owned?.stars ?? 1;
  const growth = (1 + 0.14 * (level - 1)) * (1 + 0.25 * (stars - 1));
  const atk = Math.max(1, Math.round(def.baseAtk * growth * mods.atkMultiplier));
  const maxHp = Math.max(10, Math.round(def.baseHp * growth * mods.hpMultiplier));
  const hasteFactor = 1 + mods.hastePct / 100;
  const attackIntervalMs = Math.max(400, Math.round(def.attackIntervalMs / hasteFactor));
  const critChance = Math.min(0.95, def.critChance + mods.critBonus);

  return { atk, maxHp, attackIntervalMs, critChance };
}

export function computeSquadPowerRating(state: GameState): number {
  const mods = computeSquadModifiers(state);
  const slotLimit = unlockedSquadSlotCount(state.skills.combat_mastery.level);
  let total = 0;
  for (let i = 0; i < slotLimit; i++) {
    const eid = state.squadSlots[i];
    if (!eid || !ENTITIES_BY_ID[eid]) continue;
    const stats = computeEntityCombatStats(ENTITIES_BY_ID[eid], state.ownedEntities[eid], mods);
    const dps = (stats.atk * (1 + stats.critChance * 0.75)) / (stats.attackIntervalMs / 1000);
    total += dps * 6 + stats.maxHp * 0.55;
  }
  return Math.round(total);
}

export function computePassiveGlimmerPerSecond(
  state: GameState,
  mods: ComputedSquadModifiers
): number {
  const baseNodeRate = state.glimmerNodeLevel * 2.4 * Math.pow(1.12, Math.max(0, state.glimmerNodeLevel - 1));
  const owlBonus = (state.moonOwlLevel * MOON_OWL_FAMILIAR.glimmerPerMinutePerLevel) / 60;
  return Math.round((baseNodeRate + owlBonus) * mods.glimmerMultiplier * 10) / 10;
}

export function computeStageNumber(zoneId: string, wave: number): number {
  const zone = WORLD_ZONES_BY_ID[zoneId];
  const zoneIdx = zone ? zone.index : 0;
  return zoneIdx * 10 + wave;
}

export function canTriggerAstralConvergence(state: GameState): boolean {
  return state.highestStageReached >= 50 || state.completedChapters.includes(5);
}

/**
 * Transparent diminishing-returns Prestige formula for Astral Shards.
 */
export function computePendingAstralShards(state: GameState): number {
  if (!canTriggerAstralConvergence(state)) return 0;
  const effectiveStage = Math.max(10, state.highestStageReached - 35);
  const stageTerm = Math.pow(effectiveStage, 0.72);
  const chapterMult = 1 + state.completedChapters.length * 0.15;
  const glimmerTerm = 1 + Math.log10(1 + state.lifetimeGlimmer / 20000) * 0.45;
  return Math.max(3, Math.floor(stageTerm * chapterMult * glimmerTerm));
}
