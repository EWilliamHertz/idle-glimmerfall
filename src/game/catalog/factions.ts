import type { CrossFactionSynergy, FactionDefinition, FactionId } from '../../types/game';

export const FACTIONS: Record<FactionId, FactionDefinition> = {
  Solari: {
    id: 'Solari',
    name: 'Solari',
    title: 'Keepers of the Dawnforge',
    primaryHex: '#F59E0B',
    secondaryHex: '#F2A900',
    mangaDistrict: 'The Helios Spire',
    mmoBastion: 'Solari Sun-Citadel',
    identitySummary:
      'Frontline bulwarks, damage absorption shields, and Solar Charge buildup. Reaching 100 Solar Charge triggers Zenith State (+25% squad damage & heals the allied Nexus).',
    synergy2Piece: {
      label: 'Dawnforge Aegis (2)',
      description: '+18% Max HP, +6 Solar Charge per attack, and Allied Nexus gains +15% Shield Barrier on wave start.',
    },
    synergy4Piece: {
      label: 'Ascendant Helios (4)',
      description: '+40% Max HP, +12 Solar Charge per attack, and Zenith State bonus rises to +40% Squad Damage & +25% Nexus Heal.',
    },
  },
  Umbri: {
    id: 'Umbri',
    name: 'Umbri',
    title: 'Court of Graveglass',
    primaryHex: '#A855F7',
    secondaryHex: '#9B30FF',
    mangaDistrict: 'The Obsidian Veil',
    mmoBastion: 'Umbri Sepulcher Undercity',
    identitySummary:
      'Opening Stealth ambush criticals, Lethal execute multipliers against wounded foes (<35% HP), Lifesteal essence drain, and Void Harvest scaling as enemies fall.',
    synergy2Piece: {
      label: 'Graveglass Ambush (2)',
      description: '+15% Crit Chance, +25% Lethal Execute damage vs. foes below 35% HP, and +8% Lifesteal to Allied Nexus.',
    },
    synergy4Piece: {
      label: 'Sovereign Eclipse (4)',
      description: '+30% Crit Chance, +60% Lethal Execute damage, +15% Lifesteal, and Void Harvest stacks grant +2% Squad ATK each (up to +50%).',
    },
  },
  Terra: {
    id: 'Terra',
    name: 'Terra',
    title: 'The Rootbound Conclave',
    primaryHex: '#10B981',
    secondaryHex: '#22E07B',
    mangaDistrict: 'The Verdant Fault',
    mmoBastion: 'Terra Ironwood Wilds',
    identitySummary:
      'Overwhelm tramples excess lethal damage onto the next wave/boss, living root regeneration, Thornbark damage reflection, and accelerated Glimmer Node extraction.',
    synergy2Piece: {
      label: 'Leyline Roots (2)',
      description: '55% Overwhelm trample carry, +20% Thornbark reflection, and +20% Glimmer Node passive Resonance.',
    },
    synergy4Piece: {
      label: 'Primordial World-Soul (4)',
      description: '100% Overwhelm trample carry, +45% Thornbark reflection, +45% Glimmer Node yield, and 3% Squad & Nexus HP regen/s.',
    },
  },
  Aether: {
    id: 'Aether',
    name: 'Aether',
    title: 'Architects of Singularity',
    primaryHex: '#06B6D4',
    secondaryHex: '#00BFFF',
    mangaDistrict: 'The Chronos Ring',
    mmoBastion: 'Aether Astral Spire',
    identitySummary:
      'Evasive units bypass enemy Guard blockers, global cooldown haste, temporal stasis/freeze, and Spell Echo (% chance to double-cast equipped Rites and Flashes for free).',
    synergy2Piece: {
      label: 'Chronos Slipstream (2)',
      description: '+16% Attack & Cooldown Haste, +22% Spell Echo free double-cast chance on Rites & Flashes.',
    },
    synergy4Piece: {
      label: 'Singularity Convergence (4)',
      description: '+32% Attack & Cooldown Haste, +45% Spell Echo chance, and Rites freeze enemy attack timers for 1.5s.',
    },
  },
};

export const CROSS_FACTION_RESONANCES: readonly CrossFactionSynergy[] = [
  {
    id: 'sun_grove',
    name: 'Sun-Grove Harmony',
    factions: ['Solari', 'Terra'],
    description: '2 Solari + 2 Terra: Sunlight feeds the World-Roots — +25% Glimmer Gain & +1.5 Nexus HP/s.',
    bonuses: { glimmerPct: 25, hpPct: 15, nexusRegenPerSec: 1.5 },
  },
  {
    id: 'chrono_eclipse',
    name: 'Chrono-Eclipse Covenant',
    factions: ['Umbri', 'Aether'],
    description: '2 Umbri + 2 Aether: Stolen moments sharpen the blade — +20% Crit & +18% Cooldown Haste.',
    bonuses: { critPct: 20, hastePct: 18, atkPct: 15 },
  },
  {
    id: 'twilight_dawn',
    name: 'Twilight Dawn Balance',
    factions: ['Solari', 'Umbri'],
    description: '2 Solari + 2 Umbri: Light and Shadow strike as one — +28% Squad ATK & +10% Crit.',
    bonuses: { atkPct: 28, critPct: 10 },
  },
  {
    id: 'living_singularity',
    name: 'Living Singularity',
    factions: ['Terra', 'Aether'],
    description: '2 Terra + 2 Aether: Fractal Leylines surge — +30% Glimmer Gain & +15% Attack Haste.',
    bonuses: { glimmerPct: 30, hastePct: 15 },
  },
  {
    id: 'astral_sunforge',
    name: 'Astral Sunforge',
    factions: ['Solari', 'Aether'],
    description: '2 Solari + 2 Aether: Starfire Refracted — +20% Squad ATK, +15% Max HP & +12% Haste.',
    bonuses: { atkPct: 20, hpPct: 15, hastePct: 12 },
  },
  {
    id: 'grave_root',
    name: 'Grave-Root Cycle',
    factions: ['Umbri', 'Terra'],
    description: '2 Umbri + 2 Terra: Decay fuels rebirth — +22% Squad ATK, +20% Max HP & +1.0 Nexus HP/s.',
    bonuses: { atkPct: 22, hpPct: 20, nexusRegenPerSec: 1.0 },
  },
];

export const FACTION_ORDER: readonly FactionId[] = ['Solari', 'Umbri', 'Terra', 'Aether'];
