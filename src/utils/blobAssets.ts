import { AWK_STATIC_CARDS, type AwkCompactCard } from '../game/catalog/awkManifestStatic';
import type { CardRarity, FactionId } from '../types/game';

export const BLOB_BASE_URL = 'https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall';
export const AWK_MANIFEST_URL = `${BLOB_BASE_URL}/manifest/awk_322_manifest.json`;
export const OST_BASE_URL = 'https://uviycqegnbsx1wu2.public.blob.vercel-storage.com/manga/ost';
export const CINEMATICS_BASE_URL = 'https://o20ql1pn6r6cwj04.public.blob.vercel-storage.com/glimmerfall/cinematics';

export const FACTION_EMBLEMS: Record<FactionId, { png: string; webp: string }> = {
  Solari: {
    png: `${BLOB_BASE_URL}/factions/solari_nobg.png`,
    webp: `${BLOB_BASE_URL}/factions/solari.webp`,
  },
  Umbri: {
    png: `${BLOB_BASE_URL}/factions/umbri_nobg.png`,
    webp: `${BLOB_BASE_URL}/factions/umbri.webp`,
  },
  Terra: {
    png: `${BLOB_BASE_URL}/factions/terra_nobg.png`,
    webp: `${BLOB_BASE_URL}/factions/terra.webp`,
  },
  Aether: {
    png: `${BLOB_BASE_URL}/factions/aether_nobg.png`,
    webp: `${BLOB_BASE_URL}/factions/aether.webp`,
  },
};

export const OFFICIAL_LOGOS = {
  compact256: `${BLOB_BASE_URL}/logos/glimmerfall-logo-256.png`,
  fullHero: `${BLOB_BASE_URL}/logos/glimmerfall-logo.png`,
  cardbackWebp: `${BLOB_BASE_URL}/frames/cardback.webp`,
  heroBackdrop: `${BLOB_BASE_URL}/static/hero_bg-LEXvPiF25DW4GwYAIML7yqFaTveuiz.png`,
} as const;

export const RARITY_ICONS: Record<CardRarity, string> = {
  Common: `${BLOB_BASE_URL}/static/rarity_common-tuHj85Rai6aSc8qW2RyEqhNeTxXptX.svg`,
  Uncommon: `${BLOB_BASE_URL}/static/rarity_uncommon-g7mzZv9t48OCGMfoDjfNqwFn1BGpxt.svg`,
  Rare: `${BLOB_BASE_URL}/static/rarity_rare-4bDZ8wMiRhs2soTjHbD2aBJsMnMddj.svg`,
  Epic: `${BLOB_BASE_URL}/static/rarity_mythic-QL9iyt009yFcmawQR0K0YaHbCyvCH1.svg`,
  Mythic: `${BLOB_BASE_URL}/static/rarity_mythic-QL9iyt009yFcmawQR0K0YaHbCyvCH1.svg`,
};

export interface OstTrackMeta {
  id: string;
  file: string;
  title: string;
  subtitle: string;
  faction: FactionId | 'Nexus';
  url: string;
}

export const OST_TRACKS: readonly OstTrackMeta[] = [
  {
    id: 'shattered_realm',
    file: 'shattered_realm_3x.m4a',
    title: 'Rift Over the Fractured Nexus',
    subtitle: 'Ch. 01 · Main Theme',
    faction: 'Nexus',
    url: `${OST_BASE_URL}/shattered_realm_3x.m4a`,
  },
  {
    id: 'ch02_aether',
    file: 'ch02_aether_3x.m4a',
    title: 'The Singularity Parley',
    subtitle: 'Ch. 02 · Aether Astral Spire',
    faction: 'Aether',
    url: `${OST_BASE_URL}/ch02_aether_3x.m4a`,
  },
  {
    id: 'ch03_solari',
    file: 'ch03_solari_3x.m4a',
    title: 'Shadows on the Helios Bridge',
    subtitle: 'Ch. 03 · Solari Sun-Citadel',
    faction: 'Solari',
    url: `${OST_BASE_URL}/ch03_solari_3x.m4a`,
  },
  {
    id: 'ch04_umbri',
    file: 'ch04_umbri_3x.m4a',
    title: 'Reflections of Graveglass',
    subtitle: 'Ch. 04 · Umbri Sepulcher Undercity',
    faction: 'Umbri',
    url: `${OST_BASE_URL}/ch04_umbri_3x.m4a`,
  },
  {
    id: 'ch05_colossus',
    file: 'ch05_colossus_3x.m4a',
    title: 'Awakening of the Tectonic Colossus',
    subtitle: 'Ch. 05 · The Verdant Fault',
    faction: 'Terra',
    url: `${OST_BASE_URL}/ch05_colossus_3x.m4a`,
  },
  {
    id: 'ch06_sanctuary',
    file: 'ch06_sanctuary_3x.m4a',
    title: 'The Grove Sanctuary',
    subtitle: 'Ch. 06 · Sanctuary Haven',
    faction: 'Terra',
    url: `${OST_BASE_URL}/ch06_sanctuary_3x.m4a`,
  },
  {
    id: 'ch07_warzone',
    file: 'ch07_warzone_3x.m4a',
    title: 'Siege of the Three Outposts',
    subtitle: 'Ch. 07 · Nexus Caldera Warzone',
    faction: 'Solari',
    url: `${OST_BASE_URL}/ch07_warzone_3x.m4a`,
  },
  {
    id: 'ch08_duel',
    file: 'ch08_duel_3x.m4a',
    title: "The Chronomancer's Gambit",
    subtitle: 'Ch. 08 · Chronocore Citadel',
    faction: 'Aether',
    url: `${OST_BASE_URL}/ch08_duel_3x.m4a`,
  },
  {
    id: 'ch09_abyss',
    file: 'ch09_abyss_3x.m4a',
    title: 'The Nightfall King Ascends',
    subtitle: 'Ch. 09 · The Abyssal Rift',
    faction: 'Umbri',
    url: `${OST_BASE_URL}/ch09_abyss_3x.m4a`,
  },
  {
    id: 'ch10_finale',
    file: 'ch10_finale_3x.m4a',
    title: 'Astral Convergence',
    subtitle: 'Ch. 10 · Season 1 Finale',
    faction: 'Aether',
    url: `${OST_BASE_URL}/ch10_finale_3x.m4a`,
  },
  {
    id: 'terra_wilds',
    file: 'terra_3x.m4a',
    title: 'Hymn of the Ironwood',
    subtitle: 'Terra Ironwood Wilds',
    faction: 'Terra',
    url: `${OST_BASE_URL}/terra_3x.m4a`,
  },
  {
    id: 'trailer_theme',
    file: 'trailer_3x.m4a',
    title: 'Awakening Overture',
    subtitle: 'GlimmerFall Official Trailer',
    faction: 'Nexus',
    url: `${OST_BASE_URL}/trailer_3x.m4a`,
  },
];

export const CINEMATIC_CLIPS = {
  colossusEmerges: `${CINEMATICS_BASE_URL}/Colossus_emerges_from_crater_cal__439cb7c5_1080p.mp4`,
  courierFirebird: `${CINEMATICS_BASE_URL}/Courier_leaping_onto_firebird_e29b3367_1080p_2.mp4`,
  umbralAssassin: `${CINEMATICS_BASE_URL}/Assassin_leaping_with_dual_blades_af28ab91_1080p_2.mp4`,
  forestWarden: `${CINEMATICS_BASE_URL}/Forest_Warden_plants_oak_staff_44814cad_1080p_2.mp4`,
} as const;

export interface AwkManifestCard {
  collector_number: number;
  code: string;
  name: string;
  faction: FactionId;
  card_type: 'Entity' | 'Relic' | 'Rite' | 'Flash';
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Epic';
  cost: number;
  power: number | null;
  health: number | null;
  keywords: string[];
  description: string;
  lore: string;
  portrait_art_url: string;
  framed_card_url: string;
}

interface RemoteManifestPayload {
  set_code: string;
  count: number;
  cards: Array<{
    collector_number: number;
    code: string;
    name: string;
    faction: FactionId;
    card_type: 'Entity' | 'Relic' | 'Rite' | 'Flash';
    rarity: 'Common' | 'Uncommon' | 'Rare' | 'Epic';
    cost: number;
    power: number | null;
    health: number | null;
    keywords: string | null;
    description: string;
    lore: string;
    portrait_art_url: string;
    framed_card_url: string;
  }>;
}

export function buildPortraitUrlFromCode(code: string): string {
  return `${BLOB_BASE_URL}/awk-art/${code}_art.webp`;
}

export function buildFramedCardUrlFromCode(code: string): string {
  return `${BLOB_BASE_URL}/awk-cards/${code}_trim.webp`;
}

/**
 * Legacy Tuckbox Safeguard:
 * Physical 3D deck packaging URLs must strictly never be used as unit portraits or battle stage art.
 */
export function isTuckboxAssetUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /tuckbox|deckbox|packaging|box_3d/i.test(url);
}

function normalizeStaticCard(c: AwkCompactCard): AwkManifestCard {
  return {
    collector_number: c.n,
    code: c.code,
    name: c.name,
    faction: c.faction,
    card_type: c.type,
    rarity: c.rarity,
    cost: c.cost,
    power: c.atk,
    health: c.hp,
    keywords: c.kw,
    description: c.desc,
    lore: c.lore,
    portrait_art_url: buildPortraitUrlFromCode(c.code),
    framed_card_url: buildFramedCardUrlFromCode(c.code),
  };
}

// Seed synchronous maps from verified 322-card static manifest (never guesses collector numbers)
const cardsByCode = new Map<string, AwkManifestCard>();
const cardsByNameLower = new Map<string, AwkManifestCard>();
let orderedCards: AwkManifestCard[] = AWK_STATIC_CARDS.map(normalizeStaticCard);

for (const card of orderedCards) {
  cardsByCode.set(card.code.toUpperCase(), card);
  cardsByNameLower.set(card.name.trim().toLowerCase(), card);
}

let remoteManifestPromise: Promise<AwkManifestCard[]> | null = null;
let remoteSynced = false;

/**
 * Fetches and caches the live 322-card AWK manifest from Vercel Blob,
 * falling back seamlessly to the verified static index if offline.
 */
export async function syncAwkManifestFromBlob(): Promise<AwkManifestCard[]> {
  if (remoteSynced) return orderedCards;
  if (remoteManifestPromise) return remoteManifestPromise;

  remoteManifestPromise = (async () => {
    try {
      const response = await fetch(AWK_MANIFEST_URL, { mode: 'cors' });
      if (!response.ok) {
        return orderedCards;
      }
      const payload = (await response.json()) as RemoteManifestPayload;
      if (payload && Array.isArray(payload.cards) && payload.cards.length > 0) {
        const hydrated: AwkManifestCard[] = payload.cards.map((raw) => {
          const safePortrait = !isTuckboxAssetUrl(raw.portrait_art_url)
            ? raw.portrait_art_url
            : buildPortraitUrlFromCode(raw.code);
          return {
            collector_number: raw.collector_number,
            code: raw.code,
            name: raw.name,
            faction: raw.faction,
            card_type: raw.card_type,
            rarity: raw.rarity,
            cost: raw.cost,
            power: raw.power,
            health: raw.health,
            keywords:
              raw.keywords && raw.keywords !== 'None'
                ? raw.keywords
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                : [],
            description: raw.description || '',
            lore: raw.lore || '',
            portrait_art_url: safePortrait,
            framed_card_url: raw.framed_card_url || buildFramedCardUrlFromCode(raw.code),
          };
        });
        orderedCards = hydrated;
        cardsByCode.clear();
        cardsByNameLower.clear();
        for (const card of hydrated) {
          cardsByCode.set(card.code.toUpperCase(), card);
          cardsByNameLower.set(card.name.trim().toLowerCase(), card);
        }
        remoteSynced = true;
      }
    } catch {
      // Offline or blocked — keep verified 322 static fallback
    }
    return orderedCards;
  })();

  return remoteManifestPromise;
}

export function getAllAwkCards(): readonly AwkManifestCard[] {
  return orderedCards;
}

export function getCardByCode(code: string | null | undefined): AwkManifestCard | null {
  if (!code) return null;
  return cardsByCode.get(code.trim().toUpperCase()) ?? null;
}

export function getCardByName(name: string | null | undefined): AwkManifestCard | null {
  if (!name) return null;
  return cardsByNameLower.get(name.trim().toLowerCase()) ?? null;
}

/**
 * Returns clean unframed portrait illustration (`AWK_{NNN}_art.webp`) by exact card name.
 * Returns null if the name is not in the 322-card AWK manifest (so UI renders procedural faction crest + particle aura).
 */
export function getCardPortraitByName(name: string): string | null {
  const card = getCardByName(name);
  if (!card || isTuckboxAssetUrl(card.portrait_art_url)) return null;
  return card.portrait_art_url;
}

/**
 * Returns clean unframed portrait illustration (`AWK_{NNN}_art.webp`) by exact AWK code or card name.
 */
export function resolvePortraitArt(awkCode: string | null | undefined, fallbackName?: string): string | null {
  if (awkCode) {
    const byCode = getCardByCode(awkCode);
    if (byCode && !isTuckboxAssetUrl(byCode.portrait_art_url)) {
      return byCode.portrait_art_url;
    }
  }
  if (fallbackName) {
    return getCardPortraitByName(fallbackName);
  }
  return null;
}

/**
 * Returns full framed 5:7 TCG card (`AWK_{NNN}_trim.webp`) for Vault, Booster Drops, and Codex.
 */
export function getFramedCardByName(name: string): string | null {
  const card = getCardByName(name);
  return card ? card.framed_card_url : null;
}

export function resolveOstUrlByFile(fileOrId: string): string {
  const found = OST_TRACKS.find((t) => t.file === fileOrId || t.id === fileOrId);
  return found ? found.url : `${OST_BASE_URL}/shattered_realm_3x.m4a`;
}
