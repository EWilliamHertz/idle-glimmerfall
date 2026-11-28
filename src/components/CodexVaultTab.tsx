import React, { useMemo, useState } from 'react';
import { BookOpen, Box, Disc3, Music, PackageOpen, Search, Sparkles, X } from 'lucide-react';
import { STORY_CHAPTERS } from '../game/catalog/chapters';
import { FACTION_ORDER } from '../game/catalog/factions';
import { COLLECTOR_TUCKBOXES } from '../game/catalog/loadout';
import type { FactionId, GameState, PackPullResult } from '../types/game';
import {
  FACTION_EMBLEMS,
  getAllAwkCards,
  getCardByCode,
  OFFICIAL_LOGOS,
  OST_TRACKS,
  RARITY_ICONS,
  type AwkManifestCard,
} from '../utils/blobAssets';
import { FACTION_BADGE_CLASSES } from '../utils/format';

interface CodexVaultTabProps {
  state: GameState;
  lastOpenedPackPulls: PackPullResult[];
  onOpenPack: () => void;
  onSelectOstTrack: (trackFile: string | null) => void;
}

export const CodexVaultTab: React.FC<CodexVaultTabProps> = ({
  state,
  lastOpenedPackPulls,
  onOpenPack,
  onSelectOstTrack,
}) => {
  const [section, setSection] = useState<'vault' | 'codex' | 'jukebox' | 'shelf'>('vault');
  const [factionFilter, setFactionFilter] = useState<FactionId | 'ALL'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Entity' | 'Relic' | 'Rite' | 'Flash'>('ALL');
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [inspectedCard, setInspectedCard] = useState<AwkManifestCard | null>(null);

  const allCards = getAllAwkCards();
  const collectedUniqueCount = Object.keys(state.collectedAwkCards).length;

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCards.filter((c) => {
      if (factionFilter !== 'ALL' && c.faction !== factionFilter) return false;
      if (typeFilter !== 'ALL' && c.card_type !== typeFilter) return false;
      if (ownedOnly && !(state.collectedAwkCards[c.code] > 0)) return false;
      if (q && !`${c.code} ${c.name} ${c.keywords.join(' ')}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allCards, factionFilter, typeFilter, ownedOnly, search, state.collectedAwkCards]);

  return (
    <div className="space-y-3 pb-4">
      {/* Sub-Nav: 322-Card Vault | Manga Lore Codex | Season 1 OST Jukebox | Collector Tuckbox Shelf */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-nexus-panel p-1.5 rounded-xl border border-nexus-border">
        {[
          { id: 'vault', label: `🃏 AWK Vault (${collectedUniqueCount}/322)` },
          { id: 'codex', label: '📜 Lore Codex' },
          { id: 'jukebox', label: '🎵 OST Jukebox' },
          { id: 'shelf', label: '📦 Collector Shelf' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id as typeof section)}
            className={`py-1.5 px-2 rounded-lg font-semibold text-xs transition ${
              section === t.id
                ? 'bg-cyan-500 text-slate-950 shadow'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. 322-CARD AWAKENING TCG VAULT + BOOSTER PACK OPENER */}
      {section === 'vault' && (
        <div className="space-y-3">
          {/* Booster Pack Banner */}
          <section className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-nexus-panel to-cyan-500/15 border border-amber-400/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={OFFICIAL_LOGOS.cardbackWebp}
                alt="Awakening Cardback"
                className="w-11 h-16 rounded-lg object-cover border border-amber-300/50 shadow-md shrink-0"
              />
              <div>
                <h3 className="font-display font-bold text-sm text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-300" /> The Awakening (AWK) Booster Vault
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Collect all 322 canonical GlimmerFall TCG cards! Matching Champion cards also unlock or grant Star Shards to your Squad Entities.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenPack}
              disabled={state.awakeningPacks <= 0}
              className={`shrink-0 px-4 py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition ${
                state.awakeningPacks > 0
                  ? 'bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 shadow-lg hover:brightness-110'
                  : 'bg-slate-900 border border-white/10 text-slate-500 cursor-not-allowed'
              }`}
            >
              <PackageOpen className="w-4 h-4" />
              <span>Open Awakening Pack ({state.awakeningPacks})</span>
            </button>
          </section>

          {/* Recently Opened 5-Card Pack Reveal */}
          {lastOpenedPackPulls.length > 0 && (
            <section className="rounded-2xl bg-nexus-panel border border-cyan-400/40 p-3">
              <div className="text-xs font-display font-bold text-cyan-200 mb-2">
                ✨ Latest Booster Pull (Duplicates power up your Entities & Relics!):
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {lastOpenedPackPulls.map((pull, idx) => {
                  const card = getCardByCode(pull.code);
                  if (!card) return null;
                  return (
                    <button
                      key={`${pull.code}-${idx}`}
                      type="button"
                      onClick={() => setInspectedCard(card)}
                      className="group relative aspect-[5/7] rounded-xl overflow-hidden border border-amber-300/50 shadow-lg hover:scale-105 transition text-left"
                    >
                      <img
                        src={card.framed_card_url}
                        alt={card.name}
                        className="w-full h-full object-cover"
                      />
                      <span
                        className={`absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase shadow ${
                          pull.isNew
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-amber-400 text-slate-950'
                        }`}
                      >
                        {pull.isNew ? 'NEW!' : 'DUPE +PWR'}
                      </span>
                      {pull.duplicateUpgradeLabel && (
                        <div className="absolute inset-x-0 bottom-0 bg-slate-950/90 px-1.5 py-1 text-[9px] font-mono text-amber-200 leading-tight border-t border-amber-400/30">
                          {pull.duplicateUpgradeLabel}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Vault Filters */}
          <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {(['ALL', ...FACTION_ORDER] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFactionFilter(f)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                      factionFilter === f
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-slate-900 text-slate-400 border border-white/10'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1">
                {(['ALL', 'Entity', 'Relic', 'Rite', 'Flash'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setTypeFilter(tp)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                      typeFilter === tp
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-900 text-slate-400 border border-white/10'
                    }`}
                  >
                    {tp}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-44">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search 322 cards..."
                    className="w-full pl-8 pr-2.5 py-1 rounded-lg bg-slate-950 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setOwnedOnly((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                    ownedOnly
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900 border-white/10 text-slate-400'
                  }`}
                >
                  Owned Only
                </button>
              </div>
            </div>

            {/* 5:7 Framed Card Grid */}
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 max-h-[520px] overflow-y-auto pr-1">
              {filteredCards.map((card) => {
                const count = state.collectedAwkCards[card.code] ?? 0;
                const isOwned = count > 0;

                return (
                  <button
                    key={card.code}
                    type="button"
                    onClick={() => isOwned && setInspectedCard(card)}
                    className={`group relative aspect-[5/7] rounded-xl overflow-hidden border text-left transition ${
                      isOwned
                        ? 'border-white/25 hover:border-cyan-300 hover:scale-[1.03] cursor-pointer shadow-md'
                        : 'border-white/5 opacity-55 cursor-default'
                    }`}
                  >
                    <img
                      src={isOwned ? card.framed_card_url : OFFICIAL_LOGOS.cardbackWebp}
                      alt={isOwned ? card.name : `${card.code} Uncollected`}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent p-1.5">
                      <div className="font-mono text-[9px] text-cyan-300 flex items-center justify-between">
                        <span>{card.code}</span>
                        {isOwned && <span className="text-amber-300 font-bold">x{count}</span>}
                      </div>
                      <div className="text-[10px] font-semibold text-white truncate">
                        {isOwned ? card.name : '??? Unawakened'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 2. MANGA SEASON 1 LORE CODEX */}
      {section === 'codex' && (
        <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3 space-y-2.5">
          <h3 className="font-display font-bold text-sm text-white flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-amber-400" /> Canonical Universe Archive · Season 1 Chronicles
          </h3>
          <div className="space-y-2">
            {STORY_CHAPTERS.map((ch) => {
              const unlocked = state.completedChapters.includes(ch.number) || ch.number === 1;
              return (
                <div
                  key={ch.id}
                  className="p-3 rounded-xl bg-nexus-card border border-white/10 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-xs sm:text-sm text-amber-200">
                      {ch.title} · {ch.subtitle}
                    </span>
                    <span className={`px-2 py-0.5 rounded border text-[10px] ${FACTION_BADGE_CLASSES[ch.factionFocus]}`}>
                      {unlocked ? 'Deciphered' : 'Complete Chapter to Unlock'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {unlocked
                      ? ch.codexLore
                      : 'Sealed within the Fractured Nexus archives. Clear this Manga Act in Sanctuary & Quests to transcribe its chronicle.'}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. OFFICIAL EXTENDED SOUNDTRACK JUKEBOX */}
      {section === 'jukebox' && (
        <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm text-cyan-200 flex items-center gap-1.5">
              <Music className="w-4 h-4 text-cyan-400" /> GlimmerFall Official Extended OST Jukebox
            </h3>
            <button
              type="button"
              onClick={() => onSelectOstTrack(null)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                state.selectedOstOverride === null
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              Auto Biome-Matched OST
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {OST_TRACKS.map((tr) => {
              const isSelected = state.selectedOstOverride === tr.file;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => onSelectOstTrack(tr.file)}
                  className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                    isSelected
                      ? 'bg-cyan-500/20 border-cyan-400 text-white'
                      : 'bg-nexus-card hover:bg-slate-800/80 border-white/10 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Disc3
                      className={`w-5 h-5 shrink-0 ${
                        isSelected ? 'text-cyan-300 animate-spin' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{tr.title}</div>
                      <div className="text-[10px] text-slate-400 truncate">{tr.subtitle}</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-cyan-300 shrink-0">
                    {isSelected ? 'PLAYING' : 'Play'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. COLLECTOR TUCKBOX PEDESTAL SHELF (Strictly isolated with `object-contain`) */}
      {section === 'shelf' && (
        <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3 space-y-3">
          <div>
            <h3 className="font-display font-bold text-sm text-amber-200 flex items-center gap-1.5">
              <Box className="w-4 h-4 text-amber-400" /> Collector Deck Tuckbox Pedestals
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Physical First-Print GlimmerFall TCG collector editions displayed on Sanctuary Vault pedestals.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {COLLECTOR_TUCKBOXES.map((box) => {
              const unlocked = state.unlockedTuckboxes.includes(box.id);
              return (
                <div
                  key={box.id}
                  className={`p-3 rounded-2xl border flex flex-col items-center text-center gap-2 ${
                    unlocked
                      ? 'bg-gradient-to-b from-slate-900 to-nexus-card border-amber-400/35'
                      : 'bg-slate-950/60 border-white/5 opacity-55'
                  }`}
                >
                  <div className="w-28 h-36 flex items-center justify-center p-2 rounded-xl bg-slate-950/80 border border-white/10 shadow-inner">
                    <img
                      src={box.tuckboxImageUrl}
                      alt={box.name}
                      className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.85)]"
                    />
                  </div>
                  <div className="w-16 h-1.5 rounded-full bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />
                  <div className="font-display font-bold text-xs text-white">{box.name}</div>
                  <p className="text-[11px] text-slate-400 leading-snug">{box.description}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Full Framed Card Lore Inspector Modal */}
      {inspectedCard && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setInspectedCard(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-nexus-panel border border-white/20 p-4 flex flex-col sm:flex-row gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={inspectedCard.framed_card_url}
              alt={inspectedCard.name}
              className="w-44 sm:w-48 aspect-[5/7] rounded-xl object-cover mx-auto shrink-0 border border-white/20 shadow-xl"
            />
            <div className="flex flex-col justify-between min-w-0">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs text-cyan-300">
                      {inspectedCard.code} · {inspectedCard.card_type}
                    </div>
                    <h4 className="font-display font-bold text-lg text-white">
                      {inspectedCard.name}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedCard(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex items-center gap-2 mt-2">
                  <img
                    src={FACTION_EMBLEMS[inspectedCard.faction].png}
                    alt={inspectedCard.faction}
                    className="w-4 h-4 object-contain"
                  />
                  <span className="text-xs font-semibold text-slate-200">
                    {inspectedCard.faction}
                  </span>
                  <img
                    src={RARITY_ICONS[inspectedCard.rarity]}
                    alt={inspectedCard.rarity}
                    className="w-4 h-4 object-contain"
                  />
                  <span className="text-xs text-amber-200">{inspectedCard.rarity}</span>
                </div>

                {inspectedCard.description && (
                  <p className="text-xs text-cyan-100 bg-slate-950/70 border border-white/10 rounded-xl p-2.5 mt-3">
                    {inspectedCard.description}
                  </p>
                )}

                {inspectedCard.lore && (
                  <p className="text-xs text-slate-300 italic mt-3 leading-relaxed">
                    “{inspectedCard.lore}”
                  </p>
                )}
              </div>

              <div className="pt-3 mt-3 border-t border-white/10 text-[11px] font-mono text-slate-400">
                Copies in Vault: {state.collectedAwkCards[inspectedCard.code] ?? 0}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
