import {
  buildSquadCombatUnits,
  computeAlliedNexusMaxHp,
  createInitialGameState,
  CURRENT_SCHEMA_VERSION,
  spawnEnemyForZoneWave,
} from './engine';
import { levelFromSkillXp } from './math';
import type { GameState, MaterialId, SkillId } from '../types/game';

export const SAVE_STORAGE_KEY = 'glimmerfall_idle_save_v2';
export const LEGACY_STORAGE_KEY = 'glimmerfall_idle_save_v1';

/**
 * Forward-migrates any legacy or v1 save payload into the latest GameState (`CURRENT_SCHEMA_VERSION`)
 * without ever wiping player currencies, entities, skills, or collected Awakening cards.
 */
export function migrateSavePayload(raw: unknown, nowMs = Date.now()): GameState {
  const baseline = createInitialGameState(nowMs);
  if (!raw || typeof raw !== 'object') {
    return baseline;
  }

  const legacy = raw as Partial<GameState> & {
    version?: number;
    gold?: number; // v0/v1 alias safeguard -> Glimmer
    unlockedCards?: string[];
  };

  // Merge skills safely and recompute levels from XP
  const skills = { ...baseline.skills };
  if (legacy.skills && typeof legacy.skills === 'object') {
    for (const key of Object.keys(skills) as SkillId[]) {
      const incoming = legacy.skills[key];
      if (incoming && typeof incoming.xp === 'number') {
        const safeXp = Math.max(0, incoming.xp);
        skills[key] = {
          xp: safeXp,
          level: levelFromSkillXp(safeXp),
        };
      }
    }
  }

  // Merge materials safely
  const materials = { ...baseline.materials };
  if (legacy.materials && typeof legacy.materials === 'object') {
    for (const mKey of Object.keys(materials) as MaterialId[]) {
      const val = legacy.materials[mKey];
      if (typeof val === 'number' && Number.isFinite(val)) {
        materials[mKey] = Math.max(0, Math.floor(val));
      }
    }
  }

  // Migrate legacy `unlockedCards: string[]` if present into `collectedAwkCards`
  const collectedAwkCards = {
    ...baseline.collectedAwkCards,
    ...(legacy.collectedAwkCards ?? {}),
  };
  if (Array.isArray(legacy.unlockedCards)) {
    for (const code of legacy.unlockedCards) {
      if (typeof code === 'string' && code.startsWith('AWK_')) {
        collectedAwkCards[code] = Math.max(1, collectedAwkCards[code] ?? 0);
      }
    }
  }

  const glimmerValue =
    typeof legacy.glimmer === 'number'
      ? legacy.glimmer
      : typeof legacy.gold === 'number'
        ? legacy.gold
        : baseline.glimmer;

  const squadSlots: GameState['squadSlots'] =
    Array.isArray(legacy.squadSlots) && legacy.squadSlots.length === 4
      ? [
          legacy.squadSlots[0] ?? 'solari_vanguard',
          legacy.squadSlots[1] ?? null,
          legacy.squadSlots[2] ?? null,
          legacy.squadSlots[3] ?? null,
        ]
      : baseline.squadSlots;

  const currentZoneId =
    typeof legacy.currentZoneId === 'string' ? legacy.currentZoneId : baseline.currentZoneId;
  const currentWave =
    typeof legacy.currentWave === 'number' && legacy.currentWave >= 1 && legacy.currentWave <= 10
      ? legacy.currentWave
      : 1;

  const migrated: GameState = {
    ...baseline,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAtMs: typeof legacy.createdAtMs === 'number' ? legacy.createdAtMs : nowMs,
    lastSavedAtMs: typeof legacy.lastSavedAtMs === 'number' ? legacy.lastSavedAtMs : nowMs,
    totalPlayTimeMs: typeof legacy.totalPlayTimeMs === 'number' ? legacy.totalPlayTimeMs : 0,

    glimmer: Math.max(0, glimmerValue),
    lifetimeGlimmer: Math.max(glimmerValue, legacy.lifetimeGlimmer ?? glimmerValue),
    astralShards: Math.max(0, legacy.astralShards ?? 0),
    lifetimeAstralShards: Math.max(0, legacy.lifetimeAstralShards ?? 0),
    convergenceCount: Math.max(0, legacy.convergenceCount ?? 0),
    awakeningPacks: Math.max(0, legacy.awakeningPacks ?? baseline.awakeningPacks),
    siegeHonor: Math.max(0, legacy.siegeHonor ?? 0),

    glimmerNodeLevel: Math.max(1, legacy.glimmerNodeLevel ?? 1),
    sanctuaryShrineLevel: Math.max(0, legacy.sanctuaryShrineLevel ?? 0),
    moonOwlLevel: Math.max(0, Math.min(10, legacy.moonOwlLevel ?? 0)),

    squadSlots,
    equippedRelics:
      Array.isArray(legacy.equippedRelics) && legacy.equippedRelics.length === 2
        ? [legacy.equippedRelics[0] ?? null, legacy.equippedRelics[1] ?? null]
        : [null, null],
    sanctuaryRelicId: legacy.sanctuaryRelicId ?? null,
    equippedRiteId: legacy.equippedRiteId ?? 'soul_drain',
    equippedFlashId: legacy.equippedFlashId ?? 'flare_strike',

    ownedEntities: {
      ...baseline.ownedEntities,
      ...(legacy.ownedEntities ?? {}),
    },
    ownedRelics: {
      ...baseline.ownedRelics,
      ...(legacy.ownedRelics ?? {}),
    },
    unlockedRites: Array.isArray(legacy.unlockedRites)
      ? Array.from(new Set(['soul_drain', ...legacy.unlockedRites]))
      : baseline.unlockedRites,
    unlockedFlashes: Array.isArray(legacy.unlockedFlashes)
      ? Array.from(new Set(['flare_strike', ...legacy.unlockedFlashes]))
      : baseline.unlockedFlashes,
    collectedAwkCards,
    unlockedTuckboxes: Array.isArray(legacy.unlockedTuckboxes)
      ? Array.from(new Set(['awk_first_edition_solari', ...legacy.unlockedTuckboxes]))
      : baseline.unlockedTuckboxes,

    skills,
    activeSkill: legacy.activeSkill ?? null,
    materials,

    currentZoneId,
    currentWave,
    highestStageReached: Math.max(1, legacy.highestStageReached ?? 1),
    clearedZones: Array.isArray(legacy.clearedZones) ? legacy.clearedZones : [],
    completedChapters: Array.isArray(legacy.completedChapters) ? legacy.completedChapters : [],
    highestKeystoneCleared: legacy.highestKeystoneCleared ?? {},
    defeatedOutposts: Array.isArray(legacy.defeatedOutposts) ? legacy.defeatedOutposts : [],
    equippedTitle: legacy.equippedTitle ?? 'Rift Warden',
    unlockedTitles: Array.isArray(legacy.unlockedTitles)
      ? Array.from(new Set(['Rift Warden', ...legacy.unlockedTitles]))
      : ['Rift Warden'],

    constellationRanks: legacy.constellationRanks ?? {},

    onboardingStep: typeof legacy.onboardingStep === 'number' ? legacy.onboardingStep : 0,
    dailyBounties:
      Array.isArray(legacy.dailyBounties) && legacy.dailyBounties.length > 0
        ? legacy.dailyBounties
        : baseline.dailyBounties,

    audioMuted: Boolean(legacy.audioMuted),
    musicVolume: typeof legacy.musicVolume === 'number' ? legacy.musicVolume : 0.35,
    sfxVolume: typeof legacy.sfxVolume === 'number' ? legacy.sfxVolume : 0.45,
    selectedOstOverride: legacy.selectedOstOverride ?? null,

    activeEnemy: spawnEnemyForZoneWave(currentZoneId, currentWave),
    activeKeystone: null,
  };

  migrated.nexusMaxHp = computeAlliedNexusMaxHp(migrated);
  migrated.nexusHp = migrated.nexusMaxHp;
  migrated.combatUnits = buildSquadCombatUnits(migrated);
  return migrated;
}

export function loadStateFromStorage(nowMs = Date.now()): {
  state: GameState;
  wasExistingSave: boolean;
  elapsedOfflineMs: number;
} {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { state: createInitialGameState(nowMs), wasExistingSave: false, elapsedOfflineMs: 0 };
  }

  try {
    const rawStr =
      window.localStorage.getItem(SAVE_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!rawStr) {
      return { state: createInitialGameState(nowMs), wasExistingSave: false, elapsedOfflineMs: 0 };
    }
    const parsed = JSON.parse(rawStr) as unknown;
    const migrated = migrateSavePayload(parsed, nowMs);
    const elapsedOfflineMs = Math.max(0, nowMs - migrated.lastSavedAtMs);
    return { state: migrated, wasExistingSave: true, elapsedOfflineMs };
  } catch {
    return { state: createInitialGameState(nowMs), wasExistingSave: false, elapsedOfflineMs: 0 };
  }
}

export function saveStateToStorage(state: GameState, nowMs = Date.now()): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const compactToSave: Partial<GameState> = {
      ...state,
      lastSavedAtMs: nowMs,
      floatingTexts: [],
      combatLog: state.combatLog.slice(-12),
    };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(compactToSave));
  } catch {
    // Storage quota full — ignore silently
  }
}

export function exportSaveString(state: GameState): string {
  const payload = {
    ...state,
    lastSavedAtMs: Date.now(),
    floatingTexts: [],
    combatLog: [],
  };
  const json = JSON.stringify(payload);
  if (typeof window !== 'undefined' && typeof window.btoa === 'function') {
    return `GFIDLE1:${window.btoa(encodeURIComponent(json))}`;
  }
  return `GFIDLE1:${Buffer.from(encodeURIComponent(json), 'utf8').toString('base64')}`;
}

export function importSaveString(encoded: string, nowMs = Date.now()): GameState | null {
  try {
    const trimmed = encoded.trim();
    const rawBody = trimmed.startsWith('GFIDLE1:') ? trimmed.slice('GFIDLE1:'.length) : trimmed;
    let jsonStr: string;
    if (rawBody.startsWith('{')) {
      jsonStr = rawBody;
    } else if (typeof window !== 'undefined' && typeof window.atob === 'function') {
      jsonStr = decodeURIComponent(window.atob(rawBody));
    } else {
      jsonStr = decodeURIComponent(Buffer.from(rawBody, 'base64').toString('utf8'));
    }
    const parsed = JSON.parse(jsonStr) as unknown;
    return migrateSavePayload(parsed, nowMs);
  } catch {
    return null;
  }
}
