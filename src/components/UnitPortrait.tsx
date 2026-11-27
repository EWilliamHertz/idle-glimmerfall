import React, { useState } from 'react';
import { FACTIONS } from '../game/catalog/factions';
import type { CardRarity, FactionId } from '../types/game';
import { FACTION_EMBLEMS, RARITY_ICONS, resolvePortraitArt } from '../utils/blobAssets';

interface UnitPortraitProps {
  name: string;
  awkCode: string | null | undefined;
  faction: FactionId;
  rarity?: CardRarity;
  sizeClass?: string;
  roundedClass?: string;
  showFactionBadge?: boolean;
  showRarityBadge?: boolean;
}

/**
 * Renders clean unframed AWK portrait art (`AWK_{NNN}_art.webp`) resolved strictly from the 322-card manifest.
 * For MMO-exclusive champions/relics unlisted in AWK (`awkCode: null`), renders a procedural Faction Crest + Particle Aura.
 */
export const UnitPortrait: React.FC<UnitPortraitProps> = ({
  name,
  awkCode,
  faction,
  rarity,
  sizeClass = 'w-14 h-14',
  roundedClass = 'rounded-xl',
  showFactionBadge = true,
  showRarityBadge = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const portraitUrl = resolvePortraitArt(awkCode, name);
  const factionDef = FACTIONS[faction];

  return (
    <div
      className={`relative overflow-hidden select-none shrink-0 border border-white/15 bg-nexus-void ${sizeClass} ${roundedClass}`}
      style={{
        boxShadow: `inset 0 0 18px ${factionDef.primaryHex}33`,
      }}
    >
      {portraitUrl && !imgFailed ? (
        <img
          src={portraitUrl}
          alt={name}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        /* Procedural Faction Crest + Particle Aura for MMO-exclusive champions/gear */
        <div
          className="w-full h-full flex flex-col items-center justify-center relative"
          style={{
            background: `radial-gradient(circle at 50% 35%, ${factionDef.primaryHex}55 0%, #090D1D 78%)`,
          }}
        >
          <div
            className="absolute inset-1 rounded-full blur-md opacity-60 animate-pulse"
            style={{ backgroundColor: factionDef.secondaryHex }}
          />
          <img
            src={FACTION_EMBLEMS[faction].png}
            alt={faction}
            className="w-3/5 h-3/5 object-contain relative z-10 drop-shadow-[0_0_8px_rgba(255,255,255,0.6)]"
          />
        </div>
      )}

      {showFactionBadge && (
        <span className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-950/85 border border-white/20 p-0.5 flex items-center justify-center">
          <img
            src={FACTION_EMBLEMS[faction].png}
            alt={faction}
            className="w-full h-full object-contain"
          />
        </span>
      )}

      {showRarityBadge && rarity && (
        <span className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-slate-950/80 p-0.5 flex items-center justify-center">
          <img src={RARITY_ICONS[rarity]} alt={rarity} className="w-full h-full object-contain" />
        </span>
      )}
    </div>
  );
};
