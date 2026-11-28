import { describe, expect, it } from 'vitest';
import {
  buildSquadCombatUnits,
  buyRelicWithGlimmer,
  castFactionAbility,
  computeOfflineCatchup,
  createInitialGameState,
  CURRENT_SCHEMA_VERSION,
  openAwakeningPack,
  performAstralConvergence,
  simulateTick,
  tapStrikeEnemy,
  TICK_MS,
  unlockEntityWithGlimmer,
  WAVES_PER_PACK,
} from '../engine';
import {
  canTriggerAstralConvergence,
  computeEntityCombatStats,
  computePendingAstralShards,
  computeSquadModifiers,
  levelFromSkillXp,
  xpForSkillLevel,
} from '../math';
import { ENTITIES_BY_ID } from '../catalog/entities';
import { exportSaveString, importSaveString, migrateSavePayload } from '../saveSystem';
import {
  getAllAwkCards,
  getCardPortraitByName,
  getFramedCardByName,
  isTuckboxAssetUrl,
} from '../../utils/blobAssets';

describe('GlimmerFall Idle — Core Deterministic Engine & Almost-a-Hero Loop', () => {
  it('resolves all 322 AWK cards accurately and enforces Legacy Tuckbox Safeguard', () => {
    const cards = getAllAwkCards();
    expect(cards.length).toBe(322);

    expect(getCardPortraitByName('Solari Vanguard')).toBe(
      'https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_001_art.webp'
    );
    expect(getFramedCardByName('The Nightfall King')).toBe(
      'https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-cards/AWK_030_trim.webp'
    );
    expect(getCardPortraitByName('Gaia, The World-Soul')).toContain('AWK_055_art.webp');
    expect(getCardPortraitByName('Chronomancer Sage')).toContain('AWK_306_art.webp');
    expect(getCardPortraitByName('Pyremaster Lucian')).toBeNull();

    expect(isTuckboxAssetUrl('https://cdn.example.com/solari_tuckbox_3d.png')).toBe(true);
    expect(
      isTuckboxAssetUrl(
        'https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_001_art.webp'
      )
    ).toBe(false);
  });

  it('computes authentic exponential 1–99 Skill XP thresholds accurately', () => {
    expect(xpForSkillLevel(1)).toBe(0);
    expect(xpForSkillLevel(2)).toBe(83);
    expect(xpForSkillLevel(10)).toBe(1154);
    expect(xpForSkillLevel(99)).toBeGreaterThan(13_000_000);

    expect(levelFromSkillXp(0)).toBe(1);
    expect(levelFromSkillXp(82)).toBe(1);
    expect(levelFromSkillXp(83)).toBe(2);
    expect(levelFromSkillXp(15_000_000)).toBe(99);
  });

  it('activates 2-piece, 4-piece, and 2+2 Cross-Faction Resonance synergies', () => {
    const base = createInitialGameState(1000);
    base.skills.combat_mastery = { xp: xpForSkillLevel(15), level: 15 };
    base.ownedEntities = {
      ...base.ownedEntities,
      dawnblade_templar: {
        id: 'dawnblade_templar',
        level: 1,
        stars: 1,
        shards: 0,
        duplicates: 0,
      },
      forest_warden: { id: 'forest_warden', level: 1, stars: 1, shards: 0, duplicates: 0 },
      sapling_defender: {
        id: 'sapling_defender',
        level: 1,
        stars: 1,
        shards: 0,
        duplicates: 0,
      },
    };

    base.squadSlots = [
      'solari_vanguard',
      'dawnblade_templar',
      'forest_warden',
      'sapling_defender',
    ];

    const mods = computeSquadModifiers(base);
    expect(mods.factionCounts.Solari).toBe(2);
    expect(mods.factionCounts.Terra).toBe(2);
    expect(mods.activeCrossSynergy?.id).toBe('sun_grove');
    expect(mods.overwhelmCarryPct).toBeGreaterThanOrEqual(55);
  });

  it('enforces 1 Faction Ability per faction represented in Squad, supports Tap-to-Strike, and awards a Booster Pack every 5 waves', () => {
    let state = createInitialGameState(1000);
    const initialEnemyHp = state.activeEnemy.currentHp;

    // Tap-to-Strike deals immediate damage
    state = tapStrikeEnemy(state);
    expect(state.activeEnemy.currentHp).toBeLessThan(initialEnemyHp);

    // Solari Vanguard is in Squad -> Solari ability can cast; Umbri is NOT in Squad -> Umbri ability is blocked
    const beforeUmbriTry = state.activeEnemy.currentHp;
    state = castFactionAbility(state, 'Umbri');
    expect(state.activeEnemy.currentHp).toBe(beforeUmbriTry);

    state = castFactionAbility(state, 'Solari');
    expect(state.activeEnemy.currentHp).toBeLessThan(beforeUmbriTry);
    expect(state.factionAbilityCooldowns.Solari).toBeGreaterThan(0);

    // Clearing WAVES_PER_PACK (5) waves awards +1 Awakening Booster Pack
    state.awakeningPacks = 0;
    state.wavesSinceLastPack = WAVES_PER_PACK - 1;
    state.activeEnemy.currentHp = 0;
    state = simulateTick(state, TICK_MS);
    expect(state.awakeningPacks).toBe(1);
    expect(state.wavesSinceLastPack).toBe(0);
  });

  it('supports direct Glimmer Entity/Relic purchases and Duplicate card power-ups from Booster Packs', () => {
    let state = createInitialGameState(1000);
    state.glimmer = 5000;

    // Buy/Unlock an unowned Entity & Relic directly with Glimmer
    state = unlockEntityWithGlimmer(state, 'voidling_swarm');
    expect(state.ownedEntities.voidling_swarm).toBeDefined();

    state = buyRelicWithGlimmer(state, 'shadow_cloak');
    expect(state.ownedRelics.shadow_cloak).toBe(1);

    // Verify duplicate power-up scaling (+18% ATK & HP per duplicate)
    const mods = computeSquadModifiers(state);
    const baseStats = computeEntityCombatStats(
      ENTITIES_BY_ID.solari_vanguard,
      { id: 'solari_vanguard', level: 1, stars: 1, shards: 0, duplicates: 0 },
      mods
    );
    const dupedStats = computeEntityCombatStats(
      ENTITIES_BY_ID.solari_vanguard,
      { id: 'solari_vanguard', level: 1, stars: 1, shards: 0, duplicates: 2 },
      mods
    );
    expect(dupedStats.atk).toBeGreaterThan(baseStats.atk);
    expect(dupedStats.maxHp).toBeGreaterThan(baseStats.maxHp);

    // Open an Awakening Booster Pack
    state.awakeningPacks = 1;
    const packRes = openAwakeningPack(state);
    expect(packRes.pulls.length).toBe(5);
    expect(packRes.nextState.awakeningPacks).toBe(0);
  });

  it('caps Offline Catch-Up at 12h base and extends up to 24h with Rites & Grove Sanctuary', () => {
    const state = createInitialGameState(1000);
    state.activeSkill = {
      skillId: 'resonance_extraction',
      actionId: 'extract_motes',
      progressMs: 0,
    };

    const twentyHoursMs = 20 * 3600 * 1000;
    const baseCatchup = computeOfflineCatchup(state, twentyHoursMs);
    expect(baseCatchup.summary.maxCapHours).toBe(12);
    expect(baseCatchup.summary.cappedMs).toBe(12 * 3600 * 1000);
    expect(baseCatchup.summary.glimmerEarned).toBeGreaterThan(500);
    expect(baseCatchup.summary.skillXpEarned).toBeGreaterThan(1000);

    const maxedOfflineState = createInitialGameState(1000);
    maxedOfflineState.skills.rites = { xp: xpForSkillLevel(99), level: 99 };
    maxedOfflineState.ownedRelics.grove_sanctuary = 1;
    maxedOfflineState.sanctuaryRelicId = 'grove_sanctuary';

    const thirtyHoursMs = 30 * 3600 * 1000;
    const extendedCatchup = computeOfflineCatchup(maxedOfflineState, thirtyHoursMs);
    expect(extendedCatchup.summary.maxCapHours).toBe(24);
    expect(extendedCatchup.summary.cappedMs).toBe(24 * 3600 * 1000);
  });

  it('calculates Astral Convergence Shards with diminishing returns and preserves permanent meta-progress', () => {
    const state = createInitialGameState(1000);
    expect(canTriggerAstralConvergence(state)).toBe(false);
    expect(computePendingAstralShards(state)).toBe(0);

    state.highestStageReached = 75;
    state.completedChapters = [1, 2, 3, 4, 5];
    state.lifetimeGlimmer = 120_000;
    state.constellationRanks = { verdant_taproot: 2 };
    state.collectedAwkCards.AWK_055 = 1;
    state.combatUnits = buildSquadCombatUnits(state);

    expect(canTriggerAstralConvergence(state)).toBe(true);
    const pending = computePendingAstralShards(state);
    expect(pending).toBeGreaterThanOrEqual(15);

    const converged = performAstralConvergence(state);
    expect(converged.astralShards).toBe(pending);
    expect(converged.convergenceCount).toBe(1);
    expect(converged.currentZoneId).toBe('sanctuary_haven');
    expect(converged.glimmerNodeLevel).toBe(1 + 4);
    expect(converged.collectedAwkCards.AWK_055).toBe(1);
    expect(converged.completedChapters).toEqual([1, 2, 3, 4, 5]);
  });

  it('migrates legacy v1 saves forward without wiping currencies or unlocked cards and round-trips Export/Import', () => {
    const legacyV1Save = {
      schemaVersion: 1,
      gold: 4320,
      unlockedCards: ['AWK_004', 'AWK_030', 'AWK_306'],
      skills: {
        resonance_extraction: { xp: 2500 },
      },
    };

    const migrated = migrateSavePayload(legacyV1Save, 5000);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.glimmer).toBe(4320);
    expect(migrated.collectedAwkCards.AWK_004).toBe(1);
    expect(migrated.collectedAwkCards.AWK_030).toBe(1);
    expect(migrated.skills.resonance_extraction.level).toBeGreaterThan(10);

    const exported = exportSaveString(migrated);
    expect(exported.startsWith('GFIDLE1:')).toBe(true);

    const reimported = importSaveString(exported, 6000);
    expect(reimported).not.toBeNull();
    expect(reimported?.glimmer).toBe(4320);
    expect(reimported?.collectedAwkCards.AWK_306).toBe(1);
  });
});
