export type FactionId = 'Solari' | 'Umbri' | 'Terra' | 'Aether';

export type KeywordId =
  | 'Guard'
  | 'Overwhelm'
  | 'Lethal'
  | 'Shield'
  | 'Stealth'
  | 'Evasive'
  | 'Lifesteal';

export type CardRarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Mythic';

export type CardCategory = 'Entity' | 'Relic' | 'Rite' | 'Flash';

export type SkillId =
  | 'resonance_extraction'
  | 'glimmerweaving'
  | 'relic_forging'
  | 'rite_binding'
  | 'flashes'
  | 'rites'
  | 'combat_mastery';

export type MaterialId =
  | 'glimmer_mote'
  | 'sunspire_crystal'
  | 'starfall_ore'
  | 'biolum_geode'
  | 'ironwood_bark'
  | 'starlight_silk'
  | 'essence_parchment'
  | 'void_glass'
  | 'aether_prism';

export type MobileTabId = 'battle' | 'squad' | 'skills' | 'sanctuary' | 'codex';

export interface FactionDefinition {
  id: FactionId;
  name: string;
  title: string;
  primaryHex: string;
  secondaryHex: string;
  mangaDistrict: string;
  mmoBastion: string;
  identitySummary: string;
  synergy2Piece: {
    label: string;
    description: string;
  };
  synergy4Piece: {
    label: string;
    description: string;
  };
}

export interface CrossFactionSynergy {
  id: string;
  name: string;
  factions: [FactionId, FactionId];
  description: string;
  bonuses: {
    atkPct?: number;
    hpPct?: number;
    glimmerPct?: number;
    hastePct?: number;
    critPct?: number;
    nexusRegenPerSec?: number;
  };
}

export interface EntityDefinition {
  id: string;
  name: string;
  awkCode: string | null; // Exact AWK_NNN code, or null for MMO-only champions (renders procedural crest)
  faction: FactionId;
  rarity: CardRarity;
  role: 'Frontline Bulwark' | 'Vanguard Striker' | 'Arcane Weaver' | 'Apex Summon';
  baseAtk: number;
  baseHp: number;
  attackIntervalMs: number;
  critChance: number;
  keywords: KeywordId[];
  signatureTitle: string;
  signatureDesc: string;
  lore: string;
  unlockHint: string;
}

export interface RelicDefinition {
  id: string;
  name: string;
  awkCode: string | null;
  faction: FactionId;
  rarity: CardRarity;
  slotType: 'Squad' | 'Sanctuary' | 'Universal';
  stats: {
    atkPct?: number;
    hpPct?: number;
    critPct?: number;
    hastePct?: number;
    glimmerPct?: number;
    guardMitigationPct?: number;
    overwhelmPct?: number;
    lifestealPct?: number;
    spellEchoPct?: number;
    solarChargeGain?: number;
    OfflineHoursBonus?: number;
  };
  passiveDesc: string;
  lore: string;
  craftSkillLevel?: number;
  craftCost?: Partial<Record<MaterialId, number>> & { glimmer?: number };
}

export interface RiteDefinition {
  id: string;
  name: string;
  awkCode: string;
  faction: FactionId;
  rarity: CardRarity;
  cooldownMs: number;
  damageMultiplier: number; // Multiplier of total Squad DPS/ATK dealt as AoE/Boss burst
  healNexusPct?: number;
  buffDurationMs?: number;
  buffAtkPct?: number;
  solarChargeBonus?: number;
  description: string;
  lore: string;
  unlockSkillLevel?: number;
}

export interface FlashDefinition {
  id: string;
  name: string;
  awkCode: string;
  faction: FactionId;
  rarity: CardRarity;
  trigger: 'on_crit' | 'on_block' | 'on_low_nexus' | 'on_boss_cast';
  internalCooldownMs: number;
  damageMultiplier: number;
  shieldNexusPct?: number;
  stunEnemyMs?: number;
  hasteBurstPct?: number;
  description: string;
  lore: string;
  unlockSkillLevel?: number;
}

export interface CollectorTuckboxDefinition {
  id: string;
  name: string;
  faction: FactionId;
  edition: string;
  /** Strictly quarantined to Vault collector shelf pedestals (object-contain) — NEVER used as unit portraits */
  tuckboxImageUrl: string;
  description: string;
}

export interface SkillAction {
  id: string;
  name: string;
  reqLevel: number;
  durationMs: number;
  xpReward: number;
  glimmerReward?: number;
  inputs?: Partial<Record<MaterialId, number>>;
  outputs?: Partial<Record<MaterialId, number>>;
  unlocksItemId?: string; // Relic, Rite, or Flash unlocked/crafted
  description: string;
}

export interface SkillDefinition {
  id: SkillId;
  name: string;
  subtitle: string;
  factionAffinity: FactionId;
  iconName: string;
  description: string;
  skillcapeName: string;
  skillcapePerk: string;
  passivePerLevelDesc: string;
  actions: SkillAction[];
}

export interface WorldZoneDefinition {
  id: string;
  index: number; // 0 = Sanctuary Haven, 1..23 = Combat/Expedition Zones
  name: string;
  tier: 'Hub' | 'Tier I — Faction Bastion' | 'Tier II — Wild Frontier' | 'Tier III — Endgame Realm';
  faction: FactionId;
  recommendedLevel: number;
  ostTrack: string;
  enemyNames: string[];
  bossName: string;
  bossAwkCode: string | null;
  baseEnemyHp: number;
  baseEnemyAtk: number;
  glimmerBaseReward: number;
  materialDrop: MaterialId;
  lore: string;
}

export interface MythicCryptDefinition {
  id: string;
  name: string;
  faction: FactionId;
  bossName: string;
  bossSubtitle: string;
  bossAwkCode: string;
  ostTrack: string;
  cinematicFile?: string;
  baseHp: number;
  baseAtk: number;
  timeLimitMs: number;
  featuredRelicDropId: string;
  description: string;
}

export interface OutpostOpponent {
  id: string;
  commanderName: string;
  title: string;
  faction: FactionId;
  powerRating: number;
  squadEntityIds: string[];
  rewardGlimmer: number;
  rewardHonor: number;
  seasonalTitleReward?: string;
}

export interface StoryChapterDefinition {
  number: number;
  id: string;
  title: string;
  subtitle: string;
  factionFocus: FactionId;
  requiredZoneId: string;
  requiredWave: number;
  bossName: string;
  bossAwkCode: string;
  featuredEntities: string[];
  rewardEntityId?: string;
  rewardRelicId?: string;
  rewardGlimmer: number;
  ostTrack: string;
  cinematicFile?: string;
  lyraIntro: string;
  codexLore: string;
}

export interface ConstellationNodeDefinition {
  id: string;
  name: string;
  faction: FactionId;
  maxRank: number;
  baseShardCost: number;
  costStep: number;
  description: string;
  effectType:
    | 'global_atk_pct'
    | 'global_glimmer_pct'
    | 'skill_xp_pct'
    | 'solar_charge_rate'
    | 'overwhelm_trample_pct'
    | 'spell_echo_pct'
    | 'void_execute_pct'
    | 'starting_glimmer_nodes';
  effectPerRank: number;
}

export interface OwnedEntityState {
  id: string;
  level: number;
  stars: number; // 1..5
  shards: number;
}

export interface SkillProgressState {
  xp: number;
  level: number; // 1..99
}

export interface ActiveCombatUnit {
  entityId: string;
  slotIndex: number; // 0 = Frontline Guard, 1..3 = Vanguard/Backline
  currentHp: number;
  maxHp: number;
  shieldHp: number;
  attackTimerMs: number;
  stealthed: boolean;
}

export interface ActiveEnemyState {
  name: string;
  awkCode: string | null;
  faction: FactionId;
  isBoss: boolean;
  maxHp: number;
  currentHp: number;
  atk: number;
  attackTimerMs: number;
  attackIntervalMs: number;
  stunnedMs: number;
  isCastingBossSkill: boolean;
}

export interface FloatingCombatText {
  id: number;
  text: string;
  kind: 'damage' | 'crit' | 'heal' | 'glimmer' | 'zenith' | 'echo' | 'overwhelm' | 'lethal';
  xPct: number;
  yPct: number;
  createdAtMs: number;
}

export interface LeylineAnomalyState {
  id: number;
  faction: FactionId;
  xPct: number;
  yPct: number;
  expiresAtMs: number;
  bonusGlimmer: number;
}

export interface CombatLogEntry {
  id: number;
  timestampMs: number;
  text: string;
  tone: 'info' | 'crit' | 'boss' | 'loot' | 'zenith' | 'echo' | 'rite';
}

export interface ActiveKeystoneRun {
  cryptId: string;
  keystoneLevel: number;
  remainingMs: number;
  bossHp: number;
  bossMaxHp: number;
  bossAtk: number;
  bossAttackTimerMs: number;
}

export interface OfflineSummary {
  elapsedMs: number;
  cappedMs: number;
  maxCapHours: number;
  glimmerEarned: number;
  wavesCleared: number;
  skillIdTrained: SkillId | null;
  skillXpEarned: number;
  skillLevelsGained: number;
  materialsGathered: Partial<Record<MaterialId, number>>;
  cardsDiscovered: string[];
}

export interface DailyBountyState {
  id: string;
  description: string;
  target: number;
  progress: number;
  claimed: boolean;
  rewardGlimmer: number;
  rewardPacks: number;
  type: 'waves' | 'anomalies' | 'skill_actions' | 'siege';
}

export interface GameState {
  schemaVersion: number;
  createdAtMs: number;
  lastSavedAtMs: number;
  totalPlayTimeMs: number;

  // Core Currencies
  glimmer: number;
  lifetimeGlimmer: number;
  astralShards: number;
  lifetimeAstralShards: number;
  convergenceCount: number;
  awakeningPacks: number;
  siegeHonor: number;

  // Passive Generators
  glimmerNodeLevel: number;
  sanctuaryShrineLevel: number;
  moonOwlLevel: number; // 0 = unbonded, 1..10 = Moon Owl XP Familiar rank

  // Squad & Loadout
  squadSlots: [string | null, string | null, string | null, string | null]; // Slot 0 = Frontline Guard
  equippedRelics: [string | null, string | null];
  sanctuaryRelicId: string | null;
  equippedRiteId: string | null;
  equippedFlashId: string | null;

  // Ownership & Vault
  ownedEntities: Record<string, OwnedEntityState>;
  ownedRelics: Record<string, number>; // relicId -> rank (1+)
  unlockedRites: string[];
  unlockedFlashes: string[];
  collectedAwkCards: Record<string, number>; // AWK_NNN -> count
  unlockedTuckboxes: string[];

  // Skills & Materials
  skills: Record<SkillId, SkillProgressState>;
  activeSkill: {
    skillId: SkillId;
    actionId: string;
    progressMs: number;
  } | null;
  materials: Record<MaterialId, number>;

  // World Atlas & Campaign
  currentZoneId: string;
  currentWave: number; // 1..10 (wave 10 is Zone Boss)
  highestStageReached: number; // Global stage score across zones for Prestige math
  clearedZones: string[];
  completedChapters: number[]; // 1..10
  highestKeystoneCleared: Record<string, number>; // cryptId -> keystone tier
  defeatedOutposts: string[];
  equippedTitle: string;
  unlockedTitles: string[];

  // Prestige Constellations
  constellationRanks: Record<string, number>;

  // Live Runtime Combat State
  nexusHp: number;
  nexusMaxHp: number;
  nexusShield: number;
  solarCharge: number; // 0..100 -> triggers Zenith State
  zenithRemainingMs: number;
  voidHarvestStacks: number; // Umbri stacks (0..25)
  overwhelmCarryDamage: number; // Terra trample carry
  riteCooldownRemainingMs: number;
  flashCooldownRemainingMs: number;
  combatUnits: ActiveCombatUnit[];
  activeEnemy: ActiveEnemyState;
  activeKeystone: ActiveKeystoneRun | null;
  leylineAnomaly: LeylineAnomalyState | null;
  nextAnomalySpawnMs: number;

  // Metrics & Feed
  recentDpsAccumulator: number;
  recentDpsWindowMs: number;
  displayedDps: number;
  combatLog: CombatLogEntry[];
  floatingTexts: FloatingCombatText[];
  nextFloatingId: number;

  // Onboarding & Daily Bounties
  onboardingStep: number; // 0..6 (6 = completed)
  dailyBounties: DailyBountyState[];

  // Audio Preferences
  audioMuted: boolean;
  musicVolume: number;
  sfxVolume: number;
  selectedOstOverride: string | null;
}
