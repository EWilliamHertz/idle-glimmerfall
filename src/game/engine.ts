import { getAllAwkCards } from '../utils/blobAssets';
import { CONSTELLATION_NODES, STORY_CHAPTERS } from './catalog/chapters';
import { ENTITIES, ENTITIES_BY_ID } from './catalog/entities';
import { FACTION_ORDER } from './catalog/factions';
import { FACTION_ABILITIES, RELICS, RELICS_BY_ID } from './catalog/loadout';
import { SKILLS_BY_ID } from './catalog/skills';
import { MYTHIC_CRYPTS, OUTPOST_OPPONENTS, WORLD_ZONES, WORLD_ZONES_BY_ID } from './catalog/worldAtlas';
import {
  canTriggerAstralConvergence,
  computeEntityCombatStats,
  computePassiveGlimmerPerSecond,
  computePendingAstralShards,
  computeSquadModifiers,
  computeSquadPowerRating,
  computeStageNumber,
  constellationNextCost,
  entityUpgradeCost,
  glimmerNodeUpgradeCost,
  levelFromSkillXp,
  moonOwlUpgradeCost,
  sanctuaryShrineUpgradeCost,
  unlockedSquadSlotCount,
} from './math';
import type {
  ActiveCombatUnit,
  ActiveEnemyState,
  CombatLogEntry,
  DailyBountyState,
  FactionId,
  FloatingCombatText,
  GameState,
  MaterialId,
  OfflineSummary,
  PackPullResult,
  SkillId,
} from '../types/game';

export const TICK_MS = 100;
export const CURRENT_SCHEMA_VERSION = 3;
export const WAVES_PER_PACK = 5;

function deterministicRoll(seedA: number, seedB: number): number {
  const x = Math.sin(seedA * 12.9898 + seedB * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createDailyBounties(): DailyBountyState[] {
  return [
    {
      id: 'bounty_waves',
      description: 'Clear 25 Fractured Rift Waves',
      target: 25,
      progress: 0,
      claimed: false,
      rewardGlimmer: 250,
      rewardPacks: 1,
      type: 'waves',
    },
    {
      id: 'bounty_skills',
      description: 'Complete 20 Idle Skill Actions',
      target: 20,
      progress: 0,
      claimed: false,
      rewardGlimmer: 220,
      rewardPacks: 1,
      type: 'skill_actions',
    },
    {
      id: 'bounty_anomalies',
      description: 'Harvest 3 Leyline Anomalies',
      target: 3,
      progress: 0,
      claimed: false,
      rewardGlimmer: 180,
      rewardPacks: 1,
      type: 'anomalies',
    },
    {
      id: 'bounty_siege',
      description: 'Win 1 Outpost Siege Clash',
      target: 1,
      progress: 0,
      claimed: false,
      rewardGlimmer: 350,
      rewardPacks: 1,
      type: 'siege',
    },
  ];
}

export function spawnEnemyForZoneWave(zoneId: string, wave: number): ActiveEnemyState {
  const zone = WORLD_ZONES_BY_ID[zoneId] ?? WORLD_ZONES[0];
  const isBoss = wave >= 10;
  const waveScale = Math.pow(1.13, Math.max(0, wave - 1)) * (isBoss ? 2.6 : 1);
  const maxHp = Math.max(25, Math.round(zone.baseEnemyHp * waveScale));
  const atk = Math.max(
    3,
    Math.round(zone.baseEnemyAtk * (isBoss ? 1.55 : 1) * Math.pow(1.08, wave - 1))
  );
  const enemyName = isBoss
    ? zone.bossName
    : zone.enemyNames[(wave - 1) % zone.enemyNames.length];

  return {
    name: enemyName,
    awkCode: isBoss ? zone.bossAwkCode : null,
    faction: zone.faction,
    isBoss,
    maxHp,
    currentHp: maxHp,
    atk,
    attackTimerMs: 0,
    attackIntervalMs: isBoss ? 1850 : 1650,
    stunnedMs: 0,
    isCastingBossSkill: false,
  };
}

export function buildSquadCombatUnits(state: GameState): ActiveCombatUnit[] {
  const mods = computeSquadModifiers(state);
  const slotLimit = unlockedSquadSlotCount(state.skills.combat_mastery.level);
  const units: ActiveCombatUnit[] = [];

  for (let i = 0; i < slotLimit; i++) {
    const entityId = state.squadSlots[i];
    if (!entityId || !ENTITIES_BY_ID[entityId]) continue;
    const def = ENTITIES_BY_ID[entityId];
    const stats = computeEntityCombatStats(def, state.ownedEntities[entityId], mods);
    const hasOpeningShield = def.keywords.includes('Shield') || def.id === 'dawnblade_templar';
    units.push({
      entityId,
      slotIndex: i,
      currentHp: stats.maxHp,
      maxHp: stats.maxHp,
      shieldHp: hasOpeningShield ? Math.round(stats.maxHp * 0.2) : 0,
      attackTimerMs: i * 180,
      stealthed: def.keywords.includes('Stealth'),
    });
  }
  return units;
}

export function computeAlliedNexusMaxHp(state: GameState): number {
  const combatLvl = state.skills.combat_mastery.level;
  const shrineBonus = state.sanctuaryShrineLevel * 15;
  return 30 + (combatLvl - 1) * 8 + shrineBonus;
}

export function createInitialGameState(nowMs = Date.now()): GameState {
  const skills: Record<SkillId, { xp: number; level: number }> = {
    resonance_extraction: { xp: 0, level: 1 },
    glimmerweaving: { xp: 0, level: 1 },
    relic_forging: { xp: 0, level: 1 },
    rite_binding: { xp: 0, level: 1 },
    flashes: { xp: 0, level: 1 },
    rites: { xp: 0, level: 1 },
    combat_mastery: { xp: 0, level: 1 },
  };

  const materials: Record<MaterialId, number> = {
    glimmer_mote: 4,
    sunspire_crystal: 2,
    starfall_ore: 0,
    biolum_geode: 0,
    ironwood_bark: 2,
    starlight_silk: 0,
    essence_parchment: 0,
    void_glass: 0,
    aether_prism: 0,
  };

  const baseState: GameState = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAtMs: nowMs,
    lastSavedAtMs: nowMs,
    totalPlayTimeMs: 0,

    glimmer: 130,
    lifetimeGlimmer: 130,
    astralShards: 0,
    lifetimeAstralShards: 0,
    convergenceCount: 0,
    awakeningPacks: 1,
    wavesSinceLastPack: 0,
    siegeHonor: 0,

    glimmerNodeLevel: 1,
    sanctuaryShrineLevel: 0,
    moonOwlLevel: 0,

    squadSlots: ['solari_vanguard', null, null, null],
    equippedRelics: [null, null],
    sanctuaryRelicId: null,

    ownedEntities: {
      solari_vanguard: { id: 'solari_vanguard', level: 1, stars: 1, shards: 0, duplicates: 0 },
    },
    ownedRelics: {
      radiant_shield: 1,
    },
    collectedAwkCards: {
      AWK_001: 1,
      AWK_006: 1,
    },
    unlockedTuckboxes: ['awk_first_edition_solari'],

    skills,
    activeSkill: null,
    materials,

    currentZoneId: 'sanctuary_haven',
    currentWave: 1,
    highestStageReached: 1,
    clearedZones: [],
    completedChapters: [],
    highestKeystoneCleared: {},
    defeatedOutposts: [],
    equippedTitle: 'Rift Warden',
    unlockedTitles: ['Rift Warden'],

    constellationRanks: {},

    nexusHp: 30,
    nexusMaxHp: 30,
    nexusShield: 5,
    overwhelmCarryDamage: 0,
    factionAbilityCooldowns: {
      Solari: 0,
      Umbri: 0,
      Terra: 0,
      Aether: 0,
    },
    combatUnits: [],
    activeEnemy: spawnEnemyForZoneWave('sanctuary_haven', 1),
    activeKeystone: null,
    leylineAnomaly: {
      id: 1,
      faction: 'Solari',
      xPct: 72,
      yPct: 32,
      expiresAtMs: 45000,
      bonusGlimmer: 45,
    },
    nextAnomalySpawnMs: 22000,

    recentDpsAccumulator: 0,
    recentDpsWindowMs: 0,
    displayedDps: 0,
    combatLog: [
      {
        id: 1,
        timestampMs: 0,
        text: 'Herald Lyra ignited the Awakening Glimmer Font. Tap enemies to strike & clear 5 waves for a Booster Pack!',
        tone: 'info',
      },
    ],
    floatingTexts: [],
    nextFloatingId: 2,

    onboardingStep: 0,
    dailyBounties: createDailyBounties(),

    audioMuted: false,
    musicVolume: 0.35,
    sfxVolume: 0.45,
    selectedOstOverride: null,
  };

  baseState.combatUnits = buildSquadCombatUnits(baseState);
  return baseState;
}

function appendLog(
  logs: CombatLogEntry[],
  id: number,
  timestampMs: number,
  text: string,
  tone: CombatLogEntry['tone']
): CombatLogEntry[] {
  const next = [...logs, { id, timestampMs, text, tone }];
  return next.length > 36 ? next.slice(next.length - 36) : next;
}

function appendFloating(
  list: FloatingCombatText[],
  id: number,
  text: string,
  kind: FloatingCombatText['kind'],
  xPct: number,
  yPct: number,
  createdAtMs: number
): FloatingCombatText[] {
  const filtered = list.filter((f) => createdAtMs - f.createdAtMs < 1100);
  const next = [...filtered, { id, text, kind, xPct, yPct, createdAtMs }];
  return next.length > 18 ? next.slice(next.length - 18) : next;
}

export function advanceOnboardingState(state: GameState): number {
  let step = state.onboardingStep;
  if (step === 0 && (state.lifetimeGlimmer >= 145 || state.activeSkill !== null)) {
    step = 1;
  }
  const activeCount = state.squadSlots.filter(Boolean).length;
  if (step === 1 && activeCount >= 2) {
    step = 2;
  }
  const mods = computeSquadModifiers(state);
  const hasAny2Piece = Object.values(mods.factionCounts).some((c) => c >= 2);
  if (step === 2 && hasAny2Piece) {
    step = 3;
  }
  if (step === 3 && (state.equippedRelics[0] !== null || state.equippedRelics[1] !== null)) {
    step = 4;
  }
  if (
    step === 4 &&
    (state.currentZoneId !== 'sanctuary_haven' || state.completedChapters.length > 0)
  ) {
    step = 5;
  }
  return step;
}

function incrementBounty(
  bounties: DailyBountyState[],
  type: DailyBountyState['type'],
  amount = 1
): DailyBountyState[] {
  return bounties.map((b) =>
    b.type === type && !b.claimed
      ? { ...b, progress: Math.min(b.target, b.progress + amount) }
      : b
  );
}

/**
 * Helper to execute a Faction's single canonical ability (when ≥1 Entity of that faction is in Squad).
 */
function executeFactionAbilityOnState(
  state: GameState,
  faction: FactionId,
  mods: ReturnType<typeof computeSquadModifiers>,
  units: ActiveCombatUnit[],
  enemy: ActiveEnemyState,
  activeKeystone: GameState['activeKeystone'],
  nexusHp: number,
  nexusMaxHp: number,
  nexusShield: number,
  logs: CombatLogEntry[],
  floats: FloatingCombatText[],
  nextIdRef: { id: number },
  playTimeMs: number
): {
  nexusHp: number;
  nexusShield: number;
  damageDealt: number;
  logs: CombatLogEntry[];
  floats: FloatingCombatText[];
} {
  const ability = FACTION_ABILITIES[faction];
  const totalSquadAtk = Math.max(16, computeSquadTotalAtk(state, mods));

  const castOnce = (isEcho: boolean) => {
    let rawDmg = totalSquadAtk * ability.damageMultiplier * 0.65;
    if (ability.executeBonusPct) {
      const hpRatio = activeKeystone
        ? activeKeystone.bossHp / Math.max(1, activeKeystone.bossMaxHp)
        : enemy.currentHp / Math.max(1, enemy.maxHp);
      if (hpRatio < 0.4) {
        rawDmg *= 1 + ability.executeBonusPct / 100;
      }
    }
    const finalDmg = Math.max(1, Math.round(rawDmg));

    if (activeKeystone) {
      activeKeystone.bossHp -= finalDmg;
    } else {
      enemy.currentHp -= finalDmg;
    }

    if (ability.shieldNexusPct) {
      nexusShield = Math.min(
        nexusMaxHp,
        nexusShield + Math.round(nexusMaxHp * ability.shieldNexusPct)
      );
    }
    if (ability.healNexusPct) {
      nexusHp = Math.min(nexusMaxHp, nexusHp + Math.round(nexusMaxHp * ability.healNexusPct));
    }
    if (ability.healSquadPct) {
      for (const u of units) {
        if (u.currentHp > 0) {
          u.currentHp = Math.min(u.maxHp, u.currentHp + Math.round(u.maxHp * ability.healSquadPct));
        }
      }
    }
    if ((ability.stunEnemyMs || mods.factionCounts.Aether >= 4) && !activeKeystone) {
      enemy.stunnedMs = Math.max(enemy.stunnedMs, ability.stunEnemyMs ?? 1500);
    }

    floats = appendFloating(
      floats,
      nextIdRef.id++,
      `${isEcho ? 'ECHO ' : ''}${ability.name}: ${finalDmg}`,
      isEcho ? 'echo' : 'ability',
      70,
      28,
      playTimeMs
    );
    logs = appendLog(
      logs,
      nextIdRef.id++,
      playTimeMs,
      isEcho
        ? `🔮 Spell Echo double-cast ${faction} [${ability.name}] for ${finalDmg} DMG!`
        : `✦ ${faction} Ability [${ability.name}] struck for ${finalDmg} DMG!`,
      isEcho ? 'echo' : 'ability'
    );
    return finalDmg;
  };

  let damageDealt = castOnce(false);
  const echoRoll = deterministicRoll(playTimeMs + 99, nextIdRef.id) * 100;
  if (echoRoll < mods.spellEchoChancePct) {
    damageDealt += castOnce(true);
  }

  return { nexusHp, nexusShield, damageDealt, logs, floats };
}

/**
 * Pure deterministic fixed-timestep simulation tick (`dtMs`, normally 100ms).
 */
export function simulateTick(prevState: GameState, dtMs = TICK_MS): GameState {
  const mods = computeSquadModifiers(prevState);
  const playTimeMs = prevState.totalPlayTimeMs + dtMs;
  const nextIdRef = { id: prevState.nextFloatingId };
  let logs = prevState.combatLog;
  let floats = prevState.floatingTexts.filter((f) => playTimeMs - f.createdAtMs < 1100);
  let bounties = prevState.dailyBounties;

  // 1. Passive Glimmer Nodes + Moon Owl income
  const passivePerSec = computePassiveGlimmerPerSecond(prevState, mods);
  const passiveGain = (passivePerSec * dtMs) / 1000;
  let glimmer = prevState.glimmer + passiveGain;
  let lifetimeGlimmer = prevState.lifetimeGlimmer + passiveGain;

  // 2. Faction Ability Cooldowns (tick down only for factions present in Squad)
  const factionCds: Record<FactionId, number> = {
    Solari: Math.max(0, prevState.factionAbilityCooldowns.Solari - dtMs),
    Umbri: Math.max(0, prevState.factionAbilityCooldowns.Umbri - dtMs),
    Terra: Math.max(0, prevState.factionAbilityCooldowns.Terra - dtMs),
    Aether: Math.max(0, prevState.factionAbilityCooldowns.Aether - dtMs),
  };

  let overwhelmCarry = prevState.overwhelmCarryDamage;

  const nexusMaxHp = computeAlliedNexusMaxHp(prevState);
  let nexusHp = Math.min(nexusMaxHp, prevState.nexusHp + (mods.nexusRegenPerSec * dtMs) / 1000);
  let nexusShield = prevState.nexusShield;

  let units =
    prevState.combatUnits.length > 0
      ? prevState.combatUnits.map((u) => ({ ...u }))
      : buildSquadCombatUnits(prevState);

  if (mods.squadRegenPctPerSec > 0) {
    for (const u of units) {
      if (u.currentHp > 0) {
        u.currentHp = Math.min(
          u.maxHp,
          u.currentHp + (u.maxHp * (mods.squadRegenPctPerSec / 100) * dtMs) / 1000
        );
      }
    }
  }

  let activeKeystone = prevState.activeKeystone ? { ...prevState.activeKeystone } : null;
  let enemy = { ...prevState.activeEnemy };
  let damageDealtThisTick = 0;

  // Apply carried Terra Overwhelm damage to newly spawned enemy
  if (!activeKeystone && overwhelmCarry > 0 && enemy.currentHp > 0) {
    const trample = Math.min(enemy.currentHp - 1, Math.round(overwhelmCarry));
    if (trample > 0) {
      enemy.currentHp -= trample;
      damageDealtThisTick += trample;
      floats = appendFloating(
        floats,
        nextIdRef.id++,
        `OVERWHELM ${trample}`,
        'overwhelm',
        73,
        36,
        playTimeMs
      );
    }
    overwhelmCarry = 0;
  }

  const dealDamageToTarget = (rawDmg: number, isCrit: boolean) => {
    let finalDmg = Math.max(1, Math.round(rawDmg));
    if (activeKeystone) {
      const hpPct = activeKeystone.bossHp / Math.max(1, activeKeystone.bossMaxHp);
      if (hpPct < 0.35 && mods.factionCounts.Umbri > 0) {
        finalDmg = Math.round(finalDmg * (1 + mods.lethalExecuteBonusPct / 100));
      }
      activeKeystone.bossHp -= finalDmg;
    } else {
      const hpPct = enemy.currentHp / Math.max(1, enemy.maxHp);
      if (hpPct < 0.35 && mods.factionCounts.Umbri > 0) {
        finalDmg = Math.round(finalDmg * (1 + mods.lethalExecuteBonusPct / 100));
      }
      enemy.currentHp -= finalDmg;
    }

    damageDealtThisTick += finalDmg;
    const jitterX = 68 + ((nextIdRef.id % 5) - 2) * 4;
    const jitterY = 34 + ((nextIdRef.id % 4) - 1.5) * 6;
    floats = appendFloating(
      floats,
      nextIdRef.id++,
      `${finalDmg}${isCrit ? '!' : ''}`,
      isCrit ? 'crit' : 'damage',
      jitterX,
      jitterY,
      playTimeMs
    );
    return finalDmg;
  };

  // 3. Squad Unit Attacks
  for (const u of units) {
    if (u.currentHp <= 0) continue;
    const def = ENTITIES_BY_ID[u.entityId];
    if (!def) continue;
    const stats = computeEntityCombatStats(def, prevState.ownedEntities[u.entityId], mods);
    u.maxHp = stats.maxHp;
    u.attackTimerMs += dtMs;

    if (u.attackTimerMs >= stats.attackIntervalMs) {
      u.attackTimerMs -= stats.attackIntervalMs;
      const roll = deterministicRoll(playTimeMs + u.slotIndex * 31, nextIdRef.id);
      const isStealthAmbush = u.stealthed;
      const isCrit = isStealthAmbush || roll < stats.critChance;
      u.stealthed = false;

      let rawAtk = stats.atk * (isStealthAmbush ? 2.25 : isCrit ? 1.75 : 1.0);
      if (def.keywords.includes('Lethal')) {
        const targetHpRatio = activeKeystone
          ? activeKeystone.bossHp / Math.max(1, activeKeystone.bossMaxHp)
          : enemy.currentHp / Math.max(1, enemy.maxHp);
        if (targetHpRatio < 0.35) {
          rawAtk *= 1 + mods.lethalExecuteBonusPct / 100;
        }
      }
      if ((def.id === 'zenith_inquisitor' || def.id === 'solari_spellblade') && nexusShield > 0) {
        rawAtk *= 1.3;
      }

      const dealt = dealDamageToTarget(rawAtk, isCrit);

      const unitLifestealPct = (def.keywords.includes('Lifesteal') ? 10 : 0) + mods.lifestealPct;
      if (unitLifestealPct > 0) {
        const leech = Math.max(1, Math.round((dealt * unitLifestealPct) / 100));
        u.currentHp = Math.min(u.maxHp, u.currentHp + leech);
        nexusHp = Math.min(nexusMaxHp, nexusHp + leech * 0.25);
      }

      if (isCrit && def.id === 'voltage_savant' && factionCds.Aether > 0) {
        factionCds.Aether = Math.max(0, factionCds.Aether - 300);
      }
      if (def.id === 'mind_sculptor' && !activeKeystone && roll < 0.15) {
        enemy.stunnedMs = Math.max(enemy.stunnedMs, 400);
      }
    }
  }

  // 4. Auto-Cast 1 Faction Ability per Faction represented in Squad
  for (const fId of FACTION_ORDER) {
    if (mods.factionCounts[fId] > 0 && factionCds[fId] <= 0) {
      const def = FACTION_ABILITIES[fId];
      factionCds[fId] = Math.round(def.cooldownMs * mods.abilityCooldownMultiplier);
      const res = executeFactionAbilityOnState(
        prevState,
        fId,
        mods,
        units,
        enemy,
        activeKeystone,
        nexusHp,
        nexusMaxHp,
        nexusShield,
        logs,
        floats,
        nextIdRef,
        playTimeMs
      );
      nexusHp = res.nexusHp;
      nexusShield = res.nexusShield;
      damageDealtThisTick += res.damageDealt;
      logs = res.logs;
      floats = res.floats;
    }
  }

  // 5. Enemy or Mythic Keystone Boss Attack & Resolution
  let currentZoneId = prevState.currentZoneId;
  let currentWave = prevState.currentWave;
  let highestStageReached = prevState.highestStageReached;
  let clearedZones = prevState.clearedZones;
  let highestKeystoneCleared = prevState.highestKeystoneCleared;
  let ownedRelics = prevState.ownedRelics;
  let awakeningPacks = prevState.awakeningPacks;
  let wavesSinceLastPack = prevState.wavesSinceLastPack;
  let collectedAwkCards = prevState.collectedAwkCards;
  let materials = prevState.materials;
  let skills = prevState.skills;

  if (activeKeystone) {
    activeKeystone.remainingMs -= dtMs;
    if (activeKeystone.bossHp <= 0) {
      const cryptDef = MYTHIC_CRYPTS.find((c) => c.id === activeKeystone!.cryptId);
      const clearedTier = activeKeystone.keystoneLevel;
      const prevBest = highestKeystoneCleared[activeKeystone.cryptId] ?? 0;
      highestKeystoneCleared = {
        ...highestKeystoneCleared,
        [activeKeystone.cryptId]: Math.max(prevBest, clearedTier),
      };
      const glimmerPrize = Math.round(
        450 * Math.pow(1.45, clearedTier - 1) * mods.glimmerMultiplier
      );
      glimmer += glimmerPrize;
      lifetimeGlimmer += glimmerPrize;
      awakeningPacks += 1;

      if (cryptDef) {
        const curRank = ownedRelics[cryptDef.featuredRelicDropId] ?? 0;
        ownedRelics = {
          ...ownedRelics,
          [cryptDef.featuredRelicDropId]: curRank + 1,
        };
        logs = appendLog(
          logs,
          nextIdRef.id++,
          playTimeMs,
          `🏆 Mythic Keystone +${clearedTier} [${cryptDef.name}] conquered! +${glimmerPrize} Glimmer, +1 Booster Pack & [${RELICS_BY_ID[cryptDef.featuredRelicDropId]?.name}] powered up!`,
          'loot'
        );
      }
      activeKeystone = null;
    } else if (activeKeystone.remainingMs <= 0) {
      logs = appendLog(
        logs,
        nextIdRef.id++,
        playTimeMs,
        `⏳ Mythic Keystone timer expired! Upgrade Squad, Relics, or open Booster Packs and retry.`,
        'boss'
      );
      activeKeystone = null;
    } else {
      activeKeystone.bossAttackTimerMs += dtMs;
      if (activeKeystone.bossAttackTimerMs >= 1750) {
        activeKeystone.bossAttackTimerMs -= 1750;
        const res = applyIncomingEnemyStrike(
          activeKeystone.bossAtk,
          units,
          nexusHp,
          nexusMaxHp,
          nexusShield,
          mods,
          playTimeMs,
          nextIdRef.id
        );
        nexusHp = res.nexusHp;
        nexusShield = res.nexusShield;
        if (res.thornbarkDamage > 0) {
          activeKeystone.bossHp -= res.thornbarkDamage;
        }
        if (nexusHp <= 0) {
          logs = appendLog(
            logs,
            nextIdRef.id++,
            playTimeMs,
            `Allied Nexus overwhelmed in Keystone Crypt! Retreating to Sanctuary Haven.`,
            'boss'
          );
          nexusHp = nexusMaxHp;
          activeKeystone = null;
          units = buildSquadCombatUnits(prevState);
        }
      }
    }
  } else {
    if (enemy.currentHp <= 0) {
      const overkill = Math.abs(enemy.currentHp);
      if (mods.overwhelmCarryPct > 0 && overkill > 0) {
        overwhelmCarry = Math.round((overkill * mods.overwhelmCarryPct) / 100);
      }

      const zone = WORLD_ZONES_BY_ID[currentZoneId] ?? WORLD_ZONES[0];
      const waveGlimmer = Math.max(
        2,
        Math.round(
          zone.glimmerBaseReward *
            (enemy.isBoss ? 3.2 : 1) *
            Math.pow(1.06, currentWave - 1) *
            mods.glimmerMultiplier
        )
      );
      glimmer += waveGlimmer;
      lifetimeGlimmer += waveGlimmer;
      floats = appendFloating(
        floats,
        nextIdRef.id++,
        `+${waveGlimmer} Glimmer`,
        'glimmer',
        52,
        18,
        playTimeMs
      );

      const combatXpGain = Math.round(
        (12 + zone.index * 8 + (enemy.isBoss ? 35 : 0)) * mods.skillXpMultiplier
      );
      const newCombatXp = skills.combat_mastery.xp + combatXpGain;
      const newCombatLvl = levelFromSkillXp(newCombatXp);
      skills = {
        ...skills,
        combat_mastery: { xp: newCombatXp, level: newCombatLvl },
      };

      const dropRoll = deterministicRoll(playTimeMs + 7, nextIdRef.id);
      if (enemy.isBoss || dropRoll < 0.35) {
        const qty = enemy.isBoss ? 3 : 1;
        materials = {
          ...materials,
          [zone.materialDrop]: (materials[zone.materialDrop] ?? 0) + qty,
        };
      }

      // Every WAVES_PER_PACK (5) waves awards +1 Awakening Booster Pack!
      wavesSinceLastPack += 1;
      if (wavesSinceLastPack >= WAVES_PER_PACK) {
        wavesSinceLastPack = 0;
        awakeningPacks += 1;
        logs = appendLog(
          logs,
          nextIdRef.id++,
          playTimeMs,
          `🎁 Cleared ${WAVES_PER_PACK} waves — Earned +1 Awakening Booster Pack!`,
          'loot'
        );
      }

      if (enemy.isBoss) {
        if (!clearedZones.includes(currentZoneId)) {
          clearedZones = [...clearedZones, currentZoneId];
          awakeningPacks += 1;
        }
        const allCards = getAllAwkCards();
        const cardIdx = Math.floor(
          deterministicRoll(playTimeMs + 33, nextIdRef.id) * allCards.length
        );
        const droppedCard = allCards[cardIdx];
        if (droppedCard) {
          collectedAwkCards = {
            ...collectedAwkCards,
            [droppedCard.code]: (collectedAwkCards[droppedCard.code] ?? 0) + 1,
          };
          logs = appendLog(
            logs,
            nextIdRef.id++,
            playTimeMs,
            `👑 Defeated Zone Boss [${enemy.name}]! +${waveGlimmer} Glimmer & discovered [${droppedCard.code} ${droppedCard.name}]!`,
            'loot'
          );
        }
      }

      bounties = incrementBounty(bounties, 'waves', 1);

      const stageCleared = computeStageNumber(currentZoneId, currentWave);
      highestStageReached = Math.max(highestStageReached, stageCleared);
      currentWave = currentWave >= 10 ? 1 : currentWave + 1;
      enemy = spawnEnemyForZoneWave(currentZoneId, currentWave);

      units = buildSquadCombatUnits({
        ...prevState,
        skills,
      });
      if (mods.factionCounts.Solari >= 2) {
        const shieldAmt = Math.round(nexusMaxHp * (mods.factionCounts.Solari >= 4 ? 0.3 : 0.15));
        nexusShield = Math.max(nexusShield, shieldAmt);
      }
    } else {
      if (enemy.stunnedMs > 0) {
        enemy.stunnedMs = Math.max(0, enemy.stunnedMs - dtMs);
      } else {
        enemy.attackTimerMs += dtMs;
        enemy.isCastingBossSkill =
          enemy.isBoss && enemy.attackTimerMs >= enemy.attackIntervalMs * 0.72;

        if (enemy.attackTimerMs >= enemy.attackIntervalMs) {
          enemy.attackTimerMs -= enemy.attackIntervalMs;
          const strike = applyIncomingEnemyStrike(
            enemy.atk,
            units,
            nexusHp,
            nexusMaxHp,
            nexusShield,
            mods,
            playTimeMs,
            nextIdRef.id
          );
          nexusHp = strike.nexusHp;
          nexusShield = strike.nexusShield;
          if (strike.thornbarkDamage > 0) {
            enemy.currentHp -= strike.thornbarkDamage;
            damageDealtThisTick += strike.thornbarkDamage;
          }

          if (nexusHp <= 0) {
            nexusHp = nexusMaxHp;
            nexusShield = Math.round(nexusMaxHp * 0.2);
            currentWave = 1;
            enemy = spawnEnemyForZoneWave(currentZoneId, 1);
            units = buildSquadCombatUnits({ ...prevState, skills });
            logs = appendLog(
              logs,
              nextIdRef.id++,
              playTimeMs,
              `Allied Nexus Monolith stabilized by Herald Lyra — regrouping at Wave 1!`,
              'boss'
            );
          }
        }
      }
    }
  }

  // 6. Background Idle Skilling Tick
  let activeSkill = prevState.activeSkill ? { ...prevState.activeSkill } : null;

  if (activeSkill) {
    const skillDef = SKILLS_BY_ID[activeSkill.skillId];
    const actionDef = skillDef?.actions.find((a) => a.id === activeSkill!.actionId);
    const curSkillLvl = skills[activeSkill.skillId]?.level ?? 1;

    if (!skillDef || !actionDef || curSkillLvl < actionDef.reqLevel) {
      activeSkill = null;
    } else {
      let hasInputs = true;
      if (actionDef.inputs) {
        for (const [mat, qty] of Object.entries(actionDef.inputs) as Array<[MaterialId, number]>) {
          if ((materials[mat] ?? 0) < qty) {
            hasInputs = false;
            break;
          }
        }
      }

      if (hasInputs) {
        activeSkill.progressMs += dtMs;
        if (activeSkill.progressMs >= actionDef.durationMs) {
          activeSkill.progressMs -= actionDef.durationMs;

          if (actionDef.inputs) {
            materials = { ...materials };
            for (const [mat, qty] of Object.entries(actionDef.inputs) as Array<[MaterialId, number]>) {
              materials[mat] = Math.max(0, (materials[mat] ?? 0) - qty);
            }
          }

          if (actionDef.outputs) {
            const doubleExtract =
              activeSkill.skillId === 'resonance_extraction' &&
              skills.resonance_extraction.level >= 99
                ? 2
                : 1;
            materials = { ...materials };
            for (const [mat, qty] of Object.entries(actionDef.outputs) as Array<[MaterialId, number]>) {
              materials[mat] = (materials[mat] ?? 0) + qty * doubleExtract;
            }
          }

          if (actionDef.glimmerReward) {
            const gBonus = Math.round(actionDef.glimmerReward * mods.glimmerMultiplier);
            glimmer += gBonus;
            lifetimeGlimmer += gBonus;
          }

          const xpEarned = Math.max(1, Math.round(actionDef.xpReward * mods.skillXpMultiplier));
          const prevLvl = skills[activeSkill.skillId].level;
          const updatedXp = skills[activeSkill.skillId].xp + xpEarned;
          const updatedLvl = levelFromSkillXp(updatedXp);
          skills = {
            ...skills,
            [activeSkill.skillId]: { xp: updatedXp, level: updatedLvl },
          };

          if (actionDef.unlocksItemId && RELICS_BY_ID[actionDef.unlocksItemId]) {
            const itemId = actionDef.unlocksItemId;
            ownedRelics = {
              ...ownedRelics,
              [itemId]: (ownedRelics[itemId] ?? 0) + 1,
            };
          }

          if (updatedLvl > prevLvl) {
            logs = appendLog(
              logs,
              nextIdRef.id++,
              playTimeMs,
              `✨ [${skillDef.name}] reached Level ${updatedLvl}${updatedLvl === 99 ? ` — UNLOCKED ${skillDef.skillcapeName}!` : '!'}`,
              'loot'
            );
          }

          bounties = incrementBounty(bounties, 'skill_actions', 1);
        }
      }
    }
  }

  // 7. Leyline Anomaly Spawner
  let anomaly = prevState.leylineAnomaly;
  let nextAnomalySpawnMs = prevState.nextAnomalySpawnMs - dtMs;
  if (anomaly && playTimeMs >= anomaly.expiresAtMs) {
    anomaly = null;
  }
  if (!anomaly && nextAnomalySpawnMs <= 0) {
    const fIdx = Math.floor(deterministicRoll(playTimeMs, nextIdRef.id + 5) * 4);
    const zone = WORLD_ZONES_BY_ID[currentZoneId] ?? WORLD_ZONES[0];
    anomaly = {
      id: nextIdRef.id++,
      faction: FACTION_ORDER[fIdx],
      xPct: 24 + Math.floor(deterministicRoll(playTimeMs + 11, nextIdRef.id) * 52),
      yPct: 22 + Math.floor(deterministicRoll(playTimeMs + 23, nextIdRef.id) * 42),
      expiresAtMs: playTimeMs + 16000,
      bonusGlimmer: Math.max(25, Math.round(zone.glimmerBaseReward * 3.5 * mods.glimmerMultiplier)),
    };
    nextAnomalySpawnMs = 20000;
  }

  // 8. Rolling 1.5s DPS Meter
  let dpsAcc = prevState.recentDpsAccumulator + damageDealtThisTick;
  let dpsWin = prevState.recentDpsWindowMs + dtMs;
  let displayedDps = prevState.displayedDps;
  if (dpsWin >= 1500) {
    displayedDps = Math.round((dpsAcc / dpsWin) * 1000);
    dpsAcc = 0;
    dpsWin = 0;
  }

  const nextState: GameState = {
    ...prevState,
    totalPlayTimeMs: playTimeMs,
    glimmer,
    lifetimeGlimmer,
    awakeningPacks,
    wavesSinceLastPack,
    ownedRelics,
    collectedAwkCards,
    skills,
    activeSkill,
    materials,
    currentZoneId,
    currentWave,
    highestStageReached,
    clearedZones,
    highestKeystoneCleared,
    nexusHp,
    nexusMaxHp,
    nexusShield,
    overwhelmCarryDamage: overwhelmCarry,
    factionAbilityCooldowns: factionCds,
    combatUnits: units,
    activeEnemy: enemy,
    activeKeystone,
    leylineAnomaly: anomaly,
    nextAnomalySpawnMs,
    recentDpsAccumulator: dpsAcc,
    recentDpsWindowMs: dpsWin,
    displayedDps,
    combatLog: logs,
    floatingTexts: floats,
    nextFloatingId: nextIdRef.id,
    dailyBounties: bounties,
  };

  nextState.onboardingStep = advanceOnboardingState(nextState);
  return nextState;
}

function computeSquadTotalAtk(
  state: GameState,
  mods: ReturnType<typeof computeSquadModifiers>
): number {
  const limit = unlockedSquadSlotCount(state.skills.combat_mastery.level);
  let sum = 0;
  for (let i = 0; i < limit; i++) {
    const eid = state.squadSlots[i];
    if (eid && ENTITIES_BY_ID[eid]) {
      sum += computeEntityCombatStats(ENTITIES_BY_ID[eid], state.ownedEntities[eid], mods).atk;
    }
  }
  return sum;
}

function applyIncomingEnemyStrike(
  rawEnemyAtk: number,
  units: ActiveCombatUnit[],
  nexusHp: number,
  _nexusMaxHp: number,
  nexusShield: number,
  mods: ReturnType<typeof computeSquadModifiers>,
  playTimeMs: number,
  seed: number
): {
  nexusHp: number;
  nexusShield: number;
  thornbarkDamage: number;
} {
  const guardUnit =
    units.find((u) => u.currentHp > 0 && u.slotIndex === 0) ??
    units.find((u) => u.currentHp > 0 && ENTITIES_BY_ID[u.entityId]?.keywords.includes('Guard')) ??
    units.find((u) => u.currentHp > 0);

  if (guardUnit) {
    const def = ENTITIES_BY_ID[guardUnit.entityId];
    if (def?.keywords.includes('Evasive')) {
      const dodgeRoll = deterministicRoll(playTimeMs + 13, seed);
      if (dodgeRoll < 0.25) {
        return { nexusHp, nexusShield, thornbarkDamage: 0 };
      }
    }

    const isGuard = Boolean(def?.keywords.includes('Guard') || guardUnit.slotIndex === 0);
    const mitigation = isGuard ? mods.guardMitigationPct / 100 : 0.05;
    let incoming = Math.max(1, Math.round(rawEnemyAtk * (1 - mitigation)));

    if (guardUnit.shieldHp > 0) {
      const absorbed = Math.min(guardUnit.shieldHp, incoming);
      guardUnit.shieldHp -= absorbed;
      incoming -= absorbed;
    }
    guardUnit.currentHp = Math.max(0, guardUnit.currentHp - incoming);

    let nexusSplash = Math.max(1, Math.round(rawEnemyAtk * 0.15));
    if (nexusShield > 0) {
      const sAbs = Math.min(nexusShield, nexusSplash);
      nexusShield -= sAbs;
      nexusSplash -= sAbs;
    }
    nexusHp = Math.max(0, nexusHp - nexusSplash);

    const thornReflectPct =
      mods.thornbarkReflectPct + (def?.id === 'sapling_defender' ? 15 : 0);
    const thornbarkDamage =
      thornReflectPct > 0 ? Math.max(1, Math.round((rawEnemyAtk * thornReflectPct) / 100)) : 0;

    return { nexusHp, nexusShield, thornbarkDamage };
  }

  let direct = rawEnemyAtk;
  if (nexusShield > 0) {
    const abs = Math.min(nexusShield, direct);
    nexusShield -= abs;
    direct -= abs;
  }
  nexusHp = Math.max(0, nexusHp - direct);
  return { nexusHp, nexusShield, thornbarkDamage: 0 };
}

// ================= PLAYER INTERACTION MUTATORS (PURE) =================

/**
 * Active "Almost a Hero" style tap strike directly onto the Enemy or Keystone Boss!
 */
export function tapStrikeEnemy(state: GameState): GameState {
  const mods = computeSquadModifiers(state);
  const squadTotalAtk = Math.max(12, computeSquadTotalAtk(state, mods));
  const roll = deterministicRoll(state.totalPlayTimeMs + 19, state.nextFloatingId);
  const isCrit = roll < 0.18 + mods.critBonus;
  const tapDmg = Math.max(
    4,
    Math.round(squadTotalAtk * 0.45 * (isCrit ? 1.85 : 1))
  );

  const nextId = state.nextFloatingId + 1;
  const activeKeystone = state.activeKeystone ? { ...state.activeKeystone } : null;
  const activeEnemy = { ...state.activeEnemy };

  if (activeKeystone) {
    activeKeystone.bossHp -= tapDmg;
  } else {
    activeEnemy.currentHp -= tapDmg;
  }

  return {
    ...state,
    activeKeystone,
    activeEnemy,
    recentDpsAccumulator: state.recentDpsAccumulator + tapDmg,
    nextFloatingId: nextId + 1,
    floatingTexts: appendFloating(
      state.floatingTexts,
      nextId,
      `TAP ${tapDmg}${isCrit ? '!' : ''}`,
      isCrit ? 'crit' : 'damage',
      74,
      44,
      state.totalPlayTimeMs
    ),
  };
}

/**
 * Manual trigger for a Faction Ability when its cooldown is ready and Squad has >=1 Entity of that faction.
 */
export function castFactionAbility(state: GameState, faction: FactionId): GameState {
  const mods = computeSquadModifiers(state);
  if (mods.factionCounts[faction] <= 0) return state;
  if (state.factionAbilityCooldowns[faction] > 0) return state;

  const def = FACTION_ABILITIES[faction];
  const nextIdRef = { id: state.nextFloatingId };
  const units = state.combatUnits.map((u) => ({ ...u }));
  const enemy = { ...state.activeEnemy };
  const activeKeystone = state.activeKeystone ? { ...state.activeKeystone } : null;

  const res = executeFactionAbilityOnState(
    state,
    faction,
    mods,
    units,
    enemy,
    activeKeystone,
    state.nexusHp,
    state.nexusMaxHp,
    state.nexusShield,
    state.combatLog,
    state.floatingTexts,
    nextIdRef,
    state.totalPlayTimeMs
  );

  return {
    ...state,
    nexusHp: res.nexusHp,
    nexusShield: res.nexusShield,
    combatUnits: units,
    activeEnemy: enemy,
    activeKeystone,
    recentDpsAccumulator: state.recentDpsAccumulator + res.damageDealt,
    combatLog: res.logs,
    floatingTexts: res.floats,
    nextFloatingId: nextIdRef.id,
    factionAbilityCooldowns: {
      ...state.factionAbilityCooldowns,
      [faction]: Math.round(def.cooldownMs * mods.abilityCooldownMultiplier),
    },
  };
}

export function claimLeylineAnomaly(state: GameState): GameState {
  if (!state.leylineAnomaly) return state;
  const bonus = state.leylineAnomaly.bonusGlimmer;
  const weaveBonus = state.skills.glimmerweaving.level >= 99 ? 1.35 : 1;
  const finalBonus = Math.round(bonus * weaveBonus);
  const nextId = state.nextFloatingId + 1;

  const updated: GameState = {
    ...state,
    glimmer: state.glimmer + finalBonus,
    lifetimeGlimmer: state.lifetimeGlimmer + finalBonus,
    leylineAnomaly: null,
    nextFloatingId: nextId + 1,
    floatingTexts: appendFloating(
      state.floatingTexts,
      nextId,
      `+${finalBonus} Leyline Glimmer!`,
      'glimmer',
      state.leylineAnomaly.xPct,
      state.leylineAnomaly.yPct,
      state.totalPlayTimeMs
    ),
    combatLog: appendLog(
      state.combatLog,
      nextId,
      state.totalPlayTimeMs,
      `⚡ Harvested ${state.leylineAnomaly.faction} Leyline Anomaly for +${finalBonus} Glimmer!`,
      'loot'
    ),
    dailyBounties: incrementBounty(state.dailyBounties, 'anomalies', 1),
  };
  updated.onboardingStep = advanceOnboardingState(updated);
  return updated;
}

export function selectWorldZone(state: GameState, zoneId: string): GameState {
  const zone = WORLD_ZONES_BY_ID[zoneId];
  if (!zone) return state;
  const updated: GameState = {
    ...state,
    currentZoneId: zoneId,
    currentWave: 1,
    activeKeystone: null,
    activeEnemy: spawnEnemyForZoneWave(zoneId, 1),
    combatUnits: buildSquadCombatUnits(state),
    nexusHp: computeAlliedNexusMaxHp(state),
  };
  updated.onboardingStep = advanceOnboardingState(updated);
  return updated;
}

export function unlockEntityWithGlimmer(state: GameState, entityId: string): GameState {
  const def = ENTITIES_BY_ID[entityId];
  if (!def || state.ownedEntities[entityId]) return state;
  if (state.glimmer < def.glimmerUnlockCost) return state;

  const nextOwned = {
    ...state.ownedEntities,
    [entityId]: { id: entityId, level: 1, stars: 1, shards: 0, duplicates: 0 },
  };
  const nextSquad: GameState['squadSlots'] = [...state.squadSlots];
  const slotLimit = unlockedSquadSlotCount(state.skills.combat_mastery.level);
  for (let i = 0; i < slotLimit; i++) {
    if (nextSquad[i] === null) {
      nextSquad[i] = entityId;
      break;
    }
  }
  const nextCollected = { ...state.collectedAwkCards };
  if (def.awkCode) {
    nextCollected[def.awkCode] = (nextCollected[def.awkCode] ?? 0) + 1;
  }

  const nextState: GameState = {
    ...state,
    glimmer: state.glimmer - def.glimmerUnlockCost,
    ownedEntities: nextOwned,
    squadSlots: nextSquad,
    collectedAwkCards: nextCollected,
    nextFloatingId: state.nextFloatingId + 1,
    combatLog: appendLog(
      state.combatLog,
      state.nextFloatingId,
      state.totalPlayTimeMs,
      `✨ Recruited [${def.name}] (${def.faction}) for ${def.glimmerUnlockCost} Glimmer!`,
      'loot'
    ),
  };
  nextState.combatUnits = buildSquadCombatUnits(nextState);
  nextState.onboardingStep = advanceOnboardingState(nextState);
  return nextState;
}

export function buyRelicWithGlimmer(state: GameState, relicId: string): GameState {
  const def = RELICS_BY_ID[relicId];
  if (!def) return state;
  const curRank = state.ownedRelics[relicId] ?? 0;
  const cost = Math.round(def.glimmerBuyCost * Math.pow(1.45, curRank));
  if (state.glimmer < cost) return state;

  const nextCollected = { ...state.collectedAwkCards };
  if (def.awkCode) {
    nextCollected[def.awkCode] = (nextCollected[def.awkCode] ?? 0) + 1;
  }

  const nextState: GameState = {
    ...state,
    glimmer: state.glimmer - cost,
    ownedRelics: {
      ...state.ownedRelics,
      [relicId]: curRank + 1,
    },
    collectedAwkCards: nextCollected,
    nextFloatingId: state.nextFloatingId + 1,
    combatLog: appendLog(
      state.combatLog,
      state.nextFloatingId,
      state.totalPlayTimeMs,
      `💍 ${curRank === 0 ? 'Unlocked' : 'Upgraded'} Relic [${def.name}] to Rank ${curRank + 1}!`,
      'loot'
    ),
  };
  nextState.combatUnits = buildSquadCombatUnits(nextState);
  nextState.onboardingStep = advanceOnboardingState(nextState);
  return nextState;
}

export function summonChampionWithGlimmer(state: GameState, cost = 90): {
  nextState: GameState;
  summonedEntityId: string | null;
  awkCardCode: string | null;
} {
  if (state.glimmer < cost) {
    return { nextState: state, summonedEntityId: null, awkCardCode: null };
  }

  const ownedCount = Object.keys(state.ownedEntities).length;
  let picked = ENTITIES[0];
  if (ownedCount <= 1) {
    picked = ENTITIES_BY_ID['dawnblade_templar'];
  } else {
    const roll = deterministicRoll(
      state.totalPlayTimeMs + state.lifetimeGlimmer,
      state.nextFloatingId
    );
    const pool = ENTITIES.filter((e) =>
      roll > 0.9
        ? true
        : roll > 0.65
          ? e.rarity !== 'Mythic'
          : e.rarity === 'Common' || e.rarity === 'Uncommon' || e.rarity === 'Rare'
    );
    const idx = Math.floor(
      deterministicRoll(state.totalPlayTimeMs + 41, state.nextFloatingId + 3) * pool.length
    );
    picked = pool[idx] ?? ENTITIES[0];
  }

  const existing = state.ownedEntities[picked.id];
  const nextOwned = { ...state.ownedEntities };
  if (!existing) {
    nextOwned[picked.id] = { id: picked.id, level: 1, stars: 1, shards: 0, duplicates: 0 };
  } else {
    const duplicates = (existing.duplicates ?? 0) + 1;
    const shards = existing.shards + 1;
    const promote = shards >= existing.stars * 2 && existing.stars < 5;
    nextOwned[picked.id] = {
      ...existing,
      duplicates,
      stars: promote ? existing.stars + 1 : existing.stars,
      shards: promote ? 0 : shards,
    };
  }

  const nextSquad: GameState['squadSlots'] = [...state.squadSlots];
  const slotLimit = unlockedSquadSlotCount(state.skills.combat_mastery.level);
  if (!nextSquad.includes(picked.id)) {
    for (let i = 0; i < slotLimit; i++) {
      if (nextSquad[i] === null) {
        nextSquad[i] = picked.id;
        break;
      }
    }
  }

  const nextAwk = { ...state.collectedAwkCards };
  if (picked.awkCode) {
    nextAwk[picked.awkCode] = (nextAwk[picked.awkCode] ?? 0) + 1;
  }

  const nextState: GameState = {
    ...state,
    glimmer: state.glimmer - cost,
    ownedEntities: nextOwned,
    squadSlots: nextSquad,
    collectedAwkCards: nextAwk,
    nextFloatingId: state.nextFloatingId + 1,
    combatLog: appendLog(
      state.combatLog,
      state.nextFloatingId,
      state.totalPlayTimeMs,
      existing
        ? `🔥 Duplicate [${picked.name}] infused! (+18% Power · Total Dupes: ${nextOwned[picked.id].duplicates})`
        : `🌟 Awakening Summon answered by [${picked.name}] (${picked.faction})!`,
      'loot'
    ),
  };
  nextState.combatUnits = buildSquadCombatUnits(nextState);
  nextState.onboardingStep = advanceOnboardingState(nextState);
  return { nextState, summonedEntityId: picked.id, awkCardCode: picked.awkCode };
}

/**
 * Opens an Awakening Booster Pack (5 cards).
 * Duplicates directly power up the initial Entity (`+18%` Duplicate Power + Star shards) or Relic (`Rank +1`),
 * and duplicate non-roster AWK cards infuse Faction Duplicate Power into an owned Entity of that faction!
 */
export function openAwakeningPack(state: GameState): {
  nextState: GameState;
  drawnCodes: string[];
  pulls: PackPullResult[];
} {
  if (state.awakeningPacks <= 0) {
    return { nextState: state, drawnCodes: [], pulls: [] };
  }
  const allCards = getAllAwkCards();
  const drawnCodes: string[] = [];
  const pulls: PackPullResult[] = [];
  const nextCollected = { ...state.collectedAwkCards };
  const nextOwnedEntities = { ...state.ownedEntities };
  const nextOwnedRelics = { ...state.ownedRelics };
  const nextSquad: GameState['squadSlots'] = [...state.squadSlots];
  const slotLimit = unlockedSquadSlotCount(state.skills.combat_mastery.level);
  let bonusGlimmer = 0;

  for (let i = 0; i < 5; i++) {
    const r = deterministicRoll(state.totalPlayTimeMs + i * 73, state.nextFloatingId + i);
    const card = allCards[Math.floor(r * allCards.length)] ?? allCards[0];
    drawnCodes.push(card.code);

    const prevCount = nextCollected[card.code] ?? 0;
    const isNew = prevCount === 0;
    nextCollected[card.code] = prevCount + 1;

    let duplicateUpgradeLabel: string | null = null;
    const matchingEntity = ENTITIES.find((e) => e.awkCode === card.code);
    const matchingRelic = RELICS.find((rel) => rel.awkCode === card.code);

    if (matchingEntity) {
      const cur = nextOwnedEntities[matchingEntity.id];
      if (!cur) {
        nextOwnedEntities[matchingEntity.id] = {
          id: matchingEntity.id,
          level: 1,
          stars: 1,
          shards: 0,
          duplicates: 0,
        };
        if (!nextSquad.includes(matchingEntity.id)) {
          for (let s = 0; s < slotLimit; s++) {
            if (nextSquad[s] === null) {
              nextSquad[s] = matchingEntity.id;
              break;
            }
          }
        }
        duplicateUpgradeLabel = `Unlocked ${matchingEntity.name}!`;
      } else {
        const nextDupes = (cur.duplicates ?? 0) + 1;
        const nextShards = cur.shards + 1;
        const promote = nextShards >= 3 && cur.stars < 5;
        nextOwnedEntities[matchingEntity.id] = {
          ...cur,
          duplicates: nextDupes,
          stars: promote ? cur.stars + 1 : cur.stars,
          shards: promote ? 0 : nextShards,
        };
        duplicateUpgradeLabel = `${matchingEntity.name} +18% Power${promote ? ' & ★ UP!' : ''}`;
      }
    } else if (matchingRelic) {
      const curRank = nextOwnedRelics[matchingRelic.id] ?? 0;
      nextOwnedRelics[matchingRelic.id] = curRank + 1;
      duplicateUpgradeLabel =
        curRank === 0
          ? `Unlocked ${matchingRelic.name}!`
          : `${matchingRelic.name} Rank ${curRank + 1}!`;
    } else if (!isNew) {
      // Duplicate non-roster AWK card powers up an owned Entity of the same faction (or Relic, or grants Glimmer)
      const factionEntity = ENTITIES.find(
        (e) => e.faction === card.faction && Boolean(nextOwnedEntities[e.id])
      );
      if (factionEntity) {
        const cur = nextOwnedEntities[factionEntity.id];
        nextOwnedEntities[factionEntity.id] = {
          ...cur,
          duplicates: (cur.duplicates ?? 0) + 1,
        };
        duplicateUpgradeLabel = `${factionEntity.name} +18% Power`;
      } else {
        bonusGlimmer += 35;
        duplicateUpgradeLabel = '+35 Duplicate Glimmer';
      }
    }

    pulls.push({
      code: card.code,
      name: card.name,
      faction: card.faction,
      rarity: card.rarity,
      cardType: card.card_type,
      framedUrl: card.framed_card_url,
      isNew,
      duplicateUpgradeLabel,
    });
  }

  const nextState: GameState = {
    ...state,
    glimmer: state.glimmer + bonusGlimmer,
    lifetimeGlimmer: state.lifetimeGlimmer + bonusGlimmer,
    awakeningPacks: state.awakeningPacks - 1,
    collectedAwkCards: nextCollected,
    ownedEntities: nextOwnedEntities,
    ownedRelics: nextOwnedRelics,
    squadSlots: nextSquad,
    nextFloatingId: state.nextFloatingId + 6,
    combatLog: appendLog(
      state.combatLog,
      state.nextFloatingId,
      state.totalPlayTimeMs,
      `📦 Opened Awakening Pack! (${pulls.filter((p) => p.isNew).length} New, ${pulls.filter((p) => !p.isNew).length} Duplicates powered up your roster!)`,
      'loot'
    ),
  };
  nextState.combatUnits = buildSquadCombatUnits(nextState);
  nextState.onboardingStep = advanceOnboardingState(nextState);
  return { nextState, drawnCodes, pulls };
}

export function upgradeOwnedEntity(state: GameState, entityId: string): GameState {
  const owned = state.ownedEntities[entityId];
  if (!owned) return state;
  const cost = entityUpgradeCost(owned.level);
  if (state.glimmer < cost) return state;

  const nextState: GameState = {
    ...state,
    glimmer: state.glimmer - cost,
    ownedEntities: {
      ...state.ownedEntities,
      [entityId]: { ...owned, level: owned.level + 1 },
    },
  };
  nextState.combatUnits = buildSquadCombatUnits(nextState);
  return nextState;
}

export function assignEntityToSquadSlot(
  state: GameState,
  slotIndex: number,
  entityId: string | null
): GameState {
  const limit = unlockedSquadSlotCount(state.skills.combat_mastery.level);
  if (slotIndex < 0 || slotIndex >= limit) return state;
  if (entityId && !state.ownedEntities[entityId]) return state;

  const nextSlots: GameState['squadSlots'] = [...state.squadSlots];
  if (entityId) {
    for (let i = 0; i < 4; i++) {
      if (nextSlots[i] === entityId) nextSlots[i] = null;
    }
  }
  nextSlots[slotIndex] = entityId;

  if (nextSlots.every((s) => s === null)) {
    return state;
  }

  const nextState: GameState = {
    ...state,
    squadSlots: nextSlots,
  };
  nextState.combatUnits = buildSquadCombatUnits(nextState);
  nextState.onboardingStep = advanceOnboardingState(nextState);
  return nextState;
}

export function equipRelicInSlot(
  state: GameState,
  slot: 0 | 1 | 'sanctuary',
  relicId: string | null
): GameState {
  if (relicId && !(state.ownedRelics[relicId] > 0)) return state;
  const equippedRelics: [string | null, string | null] = [...state.equippedRelics];
  let sanctuaryRelicId = state.sanctuaryRelicId;

  if (relicId) {
    if (equippedRelics[0] === relicId) equippedRelics[0] = null;
    if (equippedRelics[1] === relicId) equippedRelics[1] = null;
    if (sanctuaryRelicId === relicId) sanctuaryRelicId = null;
  }

  if (slot === 'sanctuary') {
    sanctuaryRelicId = relicId;
  } else {
    equippedRelics[slot] = relicId;
  }

  const nextState: GameState = {
    ...state,
    equippedRelics,
    sanctuaryRelicId,
  };
  nextState.combatUnits = buildSquadCombatUnits(nextState);
  nextState.onboardingStep = advanceOnboardingState(nextState);
  return nextState;
}

export function craftOrUpgradeRelicDirect(state: GameState, relicId: string): GameState {
  const def = RELICS_BY_ID[relicId];
  if (!def || !def.craftCost) return state;
  if (state.skills.relic_forging.level < (def.craftSkillLevel ?? 1)) return state;

  const glimmerCost = def.craftCost.glimmer ?? 0;
  if (state.glimmer < glimmerCost) return state;

  for (const [mat, qty] of Object.entries(def.craftCost)) {
    if (mat === 'glimmer') continue;
    if ((state.materials[mat as MaterialId] ?? 0) < (qty ?? 0)) {
      return state;
    }
  }

  const nextMaterials = { ...state.materials };
  for (const [mat, qty] of Object.entries(def.craftCost)) {
    if (mat === 'glimmer') continue;
    nextMaterials[mat as MaterialId] -= qty ?? 0;
  }

  const nextCollected = { ...state.collectedAwkCards };
  if (def.awkCode) {
    nextCollected[def.awkCode] = (nextCollected[def.awkCode] ?? 0) + 1;
  }

  return {
    ...state,
    glimmer: state.glimmer - glimmerCost,
    materials: nextMaterials,
    ownedRelics: {
      ...state.ownedRelics,
      [relicId]: (state.ownedRelics[relicId] ?? 0) + 1,
    },
    collectedAwkCards: nextCollected,
  };
}

export function startMythicKeystoneRun(state: GameState, cryptId: string): GameState {
  const crypt = MYTHIC_CRYPTS.find((c) => c.id === cryptId);
  if (!crypt) return state;
  const nextLevel = (state.highestKeystoneCleared[cryptId] ?? 0) + 1;
  const scale = Math.pow(1.42, nextLevel - 1);
  const bossMaxHp = Math.round(crypt.baseHp * scale);
  const bossAtk = Math.round(crypt.baseAtk * Math.pow(1.22, nextLevel - 1));

  return {
    ...state,
    nexusHp: computeAlliedNexusMaxHp(state),
    combatUnits: buildSquadCombatUnits(state),
    activeKeystone: {
      cryptId,
      keystoneLevel: nextLevel,
      remainingMs: crypt.timeLimitMs,
      bossHp: bossMaxHp,
      bossMaxHp,
      bossAtk,
      bossAttackTimerMs: 0,
    },
  };
}

export interface SiegeBattleReport {
  victory: boolean;
  opponentName: string;
  playerPower: number;
  enemyPower: number;
  rounds: string[];
  glimmerWon: number;
  honorWon: number;
  unlockedTitle?: string;
}

export function runOutpostSiege(state: GameState, opponentId: string): {
  nextState: GameState;
  report: SiegeBattleReport;
} {
  const opp = OUTPOST_OPPONENTS.find((o) => o.id === opponentId) ?? OUTPOST_OPPONENTS[0];
  const playerPower = computeSquadPowerRating(state);
  const mods = computeSquadModifiers(state);
  const rounds: string[] = [];

  let playerMonolith = 30;
  let enemyMonolith = 30;
  const ratio = playerPower / Math.max(1, opp.powerRating);

  for (let r = 1; r <= 5 && playerMonolith > 0 && enemyMonolith > 0; r++) {
    const pDmg = Math.max(
      2,
      Math.round(8 * ratio * (0.9 + deterministicRoll(state.totalPlayTimeMs + r, r) * 0.25))
    );
    const eDmg = Math.max(
      2,
      Math.round(
        (8 / Math.max(0.45, ratio)) *
          (0.9 + deterministicRoll(state.totalPlayTimeMs + r * 7, r) * 0.2)
      )
    );
    enemyMonolith = Math.max(0, enemyMonolith - pDmg);
    if (enemyMonolith > 0) {
      playerMonolith = Math.max(0, playerMonolith - eDmg);
    }
    rounds.push(
      `Clash ${r}: Your Vanguard dealt ${pDmg} Monolith DMG (${enemyMonolith}/30 HP) · ${opp.commanderName} dealt ${eDmg} DMG (${playerMonolith}/30 HP).`
    );
  }

  const victory = enemyMonolith <= 0 || playerMonolith >= enemyMonolith;
  const glimmerWon = victory
    ? Math.round(opp.rewardGlimmer * mods.glimmerMultiplier)
    : Math.round(opp.rewardGlimmer * 0.15);
  const honorWon = victory ? opp.rewardHonor : 5;

  let unlockedTitles = state.unlockedTitles;
  let unlockedTitle: string | undefined;
  if (victory && opp.seasonalTitleReward && !unlockedTitles.includes(opp.seasonalTitleReward)) {
    unlockedTitles = [...unlockedTitles, opp.seasonalTitleReward];
    unlockedTitle = opp.seasonalTitleReward;
  }

  const defeatedOutposts =
    victory && !state.defeatedOutposts.includes(opp.id)
      ? [...state.defeatedOutposts, opp.id]
      : state.defeatedOutposts;

  const nextState: GameState = {
    ...state,
    glimmer: state.glimmer + glimmerWon,
    lifetimeGlimmer: state.lifetimeGlimmer + glimmerWon,
    siegeHonor: state.siegeHonor + honorWon,
    unlockedTitles,
    equippedTitle: unlockedTitle ?? state.equippedTitle,
    defeatedOutposts,
    dailyBounties: victory ? incrementBounty(state.dailyBounties, 'siege', 1) : state.dailyBounties,
  };

  return {
    nextState,
    report: {
      victory,
      opponentName: `${opp.commanderName} (${opp.title})`,
      playerPower,
      enemyPower: opp.powerRating,
      rounds,
      glimmerWon,
      honorWon,
      unlockedTitle,
    },
  };
}

export function completeStoryChapter(state: GameState, chapterNumber: number): GameState {
  const ch = STORY_CHAPTERS.find((c) => c.number === chapterNumber);
  if (!ch || state.completedChapters.includes(chapterNumber)) return state;

  const reqZone = WORLD_ZONES_BY_ID[ch.requiredZoneId];
  const reqStage = reqZone ? computeStageNumber(ch.requiredZoneId, ch.requiredWave) : 1;
  if (state.highestStageReached < reqStage && !state.clearedZones.includes(ch.requiredZoneId)) {
    return state;
  }

  const nextEntities = { ...state.ownedEntities };
  const nextCollected = { ...state.collectedAwkCards };
  if (ch.rewardEntityId && ENTITIES_BY_ID[ch.rewardEntityId]) {
    const eDef = ENTITIES_BY_ID[ch.rewardEntityId];
    if (!nextEntities[eDef.id]) {
      nextEntities[eDef.id] = { id: eDef.id, level: 1, stars: 1, shards: 0, duplicates: 0 };
    } else {
      nextEntities[eDef.id] = {
        ...nextEntities[eDef.id],
        duplicates: (nextEntities[eDef.id].duplicates ?? 0) + 1,
        stars: Math.min(5, nextEntities[eDef.id].stars + 1),
      };
    }
    if (eDef.awkCode) {
      nextCollected[eDef.awkCode] = (nextCollected[eDef.awkCode] ?? 0) + 1;
    }
  }

  const nextRelics = { ...state.ownedRelics };
  if (ch.rewardRelicId) {
    nextRelics[ch.rewardRelicId] = (nextRelics[ch.rewardRelicId] ?? 0) + 1;
    const rDef = RELICS_BY_ID[ch.rewardRelicId];
    if (rDef?.awkCode) {
      nextCollected[rDef.awkCode] = (nextCollected[rDef.awkCode] ?? 0) + 1;
    }
  }

  const nextTuckboxes = [...state.unlockedTuckboxes];
  if (chapterNumber === 4 && !nextTuckboxes.includes('awk_first_edition_umbri')) {
    nextTuckboxes.push('awk_first_edition_umbri');
  }
  if (chapterNumber === 6 && !nextTuckboxes.includes('awk_first_edition_terra')) {
    nextTuckboxes.push('awk_first_edition_terra');
  }
  if (chapterNumber === 10 && !nextTuckboxes.includes('awk_first_edition_aether')) {
    nextTuckboxes.push('awk_first_edition_aether');
  }

  const updated: GameState = {
    ...state,
    glimmer: state.glimmer + ch.rewardGlimmer,
    lifetimeGlimmer: state.lifetimeGlimmer + ch.rewardGlimmer,
    awakeningPacks: state.awakeningPacks + 1,
    completedChapters: [...state.completedChapters, chapterNumber].sort((a, b) => a - b),
    ownedEntities: nextEntities,
    ownedRelics: nextRelics,
    collectedAwkCards: nextCollected,
    unlockedTuckboxes: nextTuckboxes,
  };
  updated.onboardingStep = advanceOnboardingState(updated);
  return updated;
}

export function upgradeGlimmerNode(state: GameState): GameState {
  const cost = glimmerNodeUpgradeCost(state.glimmerNodeLevel);
  if (state.glimmer < cost) return state;
  return {
    ...state,
    glimmer: state.glimmer - cost,
    glimmerNodeLevel: state.glimmerNodeLevel + 1,
  };
}

export function upgradeSanctuaryShrine(state: GameState): GameState {
  const cost = sanctuaryShrineUpgradeCost(state.sanctuaryShrineLevel);
  if (state.glimmer < cost) return state;
  return {
    ...state,
    glimmer: state.glimmer - cost,
    sanctuaryShrineLevel: state.sanctuaryShrineLevel + 1,
  };
}

export function upgradeMoonOwlFamiliar(state: GameState): GameState {
  if (state.moonOwlLevel >= 10) return state;
  const cost = moonOwlUpgradeCost(state.moonOwlLevel);
  if (state.glimmer < cost) return state;
  return {
    ...state,
    glimmer: state.glimmer - cost,
    moonOwlLevel: state.moonOwlLevel + 1,
  };
}

export function claimDailyBounty(state: GameState, bountyId: string): GameState {
  const target = state.dailyBounties.find((b) => b.id === bountyId);
  if (!target || target.claimed || target.progress < target.target) return state;

  return {
    ...state,
    glimmer: state.glimmer + target.rewardGlimmer,
    lifetimeGlimmer: state.lifetimeGlimmer + target.rewardGlimmer,
    awakeningPacks: state.awakeningPacks + target.rewardPacks,
    dailyBounties: state.dailyBounties.map((b) =>
      b.id === bountyId ? { ...b, claimed: true } : b
    ),
  };
}

export function performAstralConvergence(state: GameState): GameState {
  if (!canTriggerAstralConvergence(state)) return state;
  const shardsEarned = computePendingAstralShards(state);
  if (shardsEarned <= 0) return state;

  const startingNodesBonus =
    (state.constellationRanks['verdant_taproot'] ?? 0) *
    (CONSTELLATION_NODES.find((n) => n.id === 'verdant_taproot')?.effectPerRank ?? 2);

  const resetEntities: GameState['ownedEntities'] = {};
  for (const [id, ent] of Object.entries(state.ownedEntities)) {
    resetEntities[id] = { ...ent, level: 1 };
  }

  const nextState: GameState = {
    ...state,
    glimmer: 150,
    astralShards: state.astralShards + shardsEarned,
    lifetimeAstralShards: state.lifetimeAstralShards + shardsEarned,
    convergenceCount: state.convergenceCount + 1,
    glimmerNodeLevel: 1 + startingNodesBonus,
    sanctuaryShrineLevel: 0,
    ownedEntities: resetEntities,
    currentZoneId: 'sanctuary_haven',
    currentWave: 1,
    highestStageReached: 1,
    clearedZones: [],
    overwhelmCarryDamage: 0,
    activeKeystone: null,
    activeEnemy: spawnEnemyForZoneWave('sanctuary_haven', 1),
    combatLog: appendLog(
      state.combatLog,
      state.nextFloatingId + 1,
      state.totalPlayTimeMs,
      `🌌 ASTRAL CONVERGENCE #${state.convergenceCount + 1}! Shattered the Nexus for +${shardsEarned} Astral Shards!`,
      'ability'
    ),
    nextFloatingId: state.nextFloatingId + 2,
  };
  nextState.nexusMaxHp = computeAlliedNexusMaxHp(nextState);
  nextState.nexusHp = nextState.nexusMaxHp;
  nextState.combatUnits = buildSquadCombatUnits(nextState);
  return nextState;
}

export function unlockConstellationRank(state: GameState, nodeId: string): GameState {
  const def = CONSTELLATION_NODES.find((n) => n.id === nodeId);
  if (!def) return state;
  const curRank = state.constellationRanks[nodeId] ?? 0;
  if (curRank >= def.maxRank) return state;
  const cost = constellationNextCost(nodeId, curRank);
  if (state.astralShards < cost) return state;

  const nextState: GameState = {
    ...state,
    astralShards: state.astralShards - cost,
    constellationRanks: {
      ...state.constellationRanks,
      [nodeId]: curRank + 1,
    },
  };
  nextState.combatUnits = buildSquadCombatUnits(nextState);
  return nextState;
}

export function computeOfflineCatchup(
  state: GameState,
  rawElapsedMs: number
): {
  nextState: GameState;
  summary: OfflineSummary;
} {
  const mods = computeSquadModifiers(state);
  const maxCapMs = mods.maxOfflineHours * 3600 * 1000;
  const cappedMs = Math.max(0, Math.min(rawElapsedMs, maxCapMs));
  const seconds = cappedMs / 1000;

  if (seconds < 30) {
    return {
      nextState: state,
      summary: {
        elapsedMs: rawElapsedMs,
        cappedMs,
        maxCapHours: mods.maxOfflineHours,
        glimmerEarned: 0,
        wavesCleared: 0,
        skillIdTrained: null,
        skillXpEarned: 0,
        skillLevelsGained: 0,
        materialsGathered: {},
        cardsDiscovered: [],
      },
    };
  }

  const zone = WORLD_ZONES_BY_ID[state.currentZoneId] ?? WORLD_ZONES[0];
  const squadPower = Math.max(15, computeSquadPowerRating(state));
  const avgEnemyHp = zone.baseEnemyHp * 1.65;
  const estWaveClearSeconds = Math.max(
    3.5,
    Math.min(28, avgEnemyHp / Math.max(8, squadPower * 0.22))
  );
  const wavesCleared = Math.max(1, Math.floor((seconds * 0.8) / estWaveClearSeconds));

  const passiveGlimmer = computePassiveGlimmerPerSecond(state, mods) * seconds;
  const combatGlimmer =
    wavesCleared * zone.glimmerBaseReward * 1.15 * mods.glimmerMultiplier;
  const glimmerEarned = Math.round(passiveGlimmer + combatGlimmer);

  const materialsGathered: Partial<Record<MaterialId, number>> = {};
  const nextMaterials = { ...state.materials };
  const combatDropCount = Math.floor(wavesCleared * 0.3);
  if (combatDropCount > 0) {
    materialsGathered[zone.materialDrop] = combatDropCount;
    nextMaterials[zone.materialDrop] = (nextMaterials[zone.materialDrop] ?? 0) + combatDropCount;
  }

  let skillIdTrained: SkillId | null = null;
  let skillXpEarned = 0;
  let skillLevelsGained = 0;
  const nextSkills = { ...state.skills };

  const offlineCombatXp = Math.round(
    wavesCleared * (8 + zone.index * 4) * mods.skillXpMultiplier
  );
  const newCombatXp = nextSkills.combat_mastery.xp + offlineCombatXp;
  nextSkills.combat_mastery = {
    xp: newCombatXp,
    level: levelFromSkillXp(newCombatXp),
  };

  if (state.activeSkill) {
    const sDef = SKILLS_BY_ID[state.activeSkill.skillId];
    const aDef = sDef?.actions.find((a) => a.id === state.activeSkill!.actionId);
    if (sDef && aDef) {
      skillIdTrained = sDef.id;
      let maxCycles = Math.floor((cappedMs * 0.85) / aDef.durationMs);
      if (aDef.inputs) {
        for (const [mat, qty] of Object.entries(aDef.inputs) as Array<[MaterialId, number]>) {
          if (qty > 0) {
            maxCycles = Math.min(maxCycles, Math.floor((nextMaterials[mat] ?? 0) / qty));
          }
        }
      }
      if (maxCycles > 0) {
        if (aDef.inputs) {
          for (const [mat, qty] of Object.entries(aDef.inputs) as Array<[MaterialId, number]>) {
            nextMaterials[mat] = Math.max(0, (nextMaterials[mat] ?? 0) - qty * maxCycles);
          }
        }
        if (aDef.outputs) {
          for (const [mat, qty] of Object.entries(aDef.outputs) as Array<[MaterialId, number]>) {
            const gained = qty * maxCycles;
            nextMaterials[mat] = (nextMaterials[mat] ?? 0) + gained;
            materialsGathered[mat] = (materialsGathered[mat] ?? 0) + gained;
          }
        }
        skillXpEarned = Math.round(maxCycles * aDef.xpReward * mods.skillXpMultiplier);
        const beforeLvl = nextSkills[sDef.id].level;
        const afterXp = nextSkills[sDef.id].xp + skillXpEarned;
        const afterLvl = levelFromSkillXp(afterXp);
        skillLevelsGained = Math.max(0, afterLvl - beforeLvl);
        nextSkills[sDef.id] = { xp: afterXp, level: afterLvl };
      }
    }
  }

  const cardRolls = Math.min(5, Math.floor(wavesCleared / 40));
  const cardsDiscovered: string[] = [];
  const nextCollected = { ...state.collectedAwkCards };
  const allCards = getAllAwkCards();
  for (let i = 0; i < cardRolls; i++) {
    const c = allCards[(wavesCleared + i * 37) % allCards.length];
    if (c) {
      cardsDiscovered.push(`${c.code} · ${c.name}`);
      nextCollected[c.code] = (nextCollected[c.code] ?? 0) + 1;
    }
  }

  const offlinePacks = Math.min(6, Math.floor(wavesCleared / WAVES_PER_PACK));

  const nextState: GameState = {
    ...state,
    totalPlayTimeMs: state.totalPlayTimeMs + cappedMs,
    glimmer: state.glimmer + glimmerEarned,
    lifetimeGlimmer: state.lifetimeGlimmer + glimmerEarned,
    awakeningPacks: state.awakeningPacks + offlinePacks,
    materials: nextMaterials,
    skills: nextSkills,
    collectedAwkCards: nextCollected,
  };

  return {
    nextState,
    summary: {
      elapsedMs: rawElapsedMs,
      cappedMs,
      maxCapHours: mods.maxOfflineHours,
      glimmerEarned,
      wavesCleared,
      skillIdTrained,
      skillXpEarned,
      skillLevelsGained,
      materialsGathered,
      cardsDiscovered,
    },
  };
}
