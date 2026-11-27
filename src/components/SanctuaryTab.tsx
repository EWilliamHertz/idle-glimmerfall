import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Crown,
  Film,
  Flame,
  KeyRound,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import { CONSTELLATION_NODES, STORY_CHAPTERS } from '../game/catalog/chapters';
import { ENTITIES_BY_ID } from '../game/catalog/entities';
import { RELICS_BY_ID } from '../game/catalog/loadout';
import { MYTHIC_CRYPTS, OUTPOST_OPPONENTS, WORLD_ZONES_BY_ID } from '../game/catalog/worldAtlas';
import type { SiegeBattleReport } from '../game/engine';
import {
  canTriggerAstralConvergence,
  computePassiveGlimmerPerSecond,
  computePendingAstralShards,
  computeSquadModifiers,
  computeSquadPowerRating,
  computeStageNumber,
  constellationNextCost,
  glimmerNodeUpgradeCost,
  sanctuaryShrineUpgradeCost,
} from '../game/math';
import type { GameState, MobileTabId } from '../types/game';
import { CINEMATICS_BASE_URL, FACTION_EMBLEMS } from '../utils/blobAssets';
import { FACTION_BADGE_CLASSES, formatNumber } from '../utils/format';
import { GlimmerCrystalIcon } from './GlimmerCrystalIcon';
import { UnitPortrait } from './UnitPortrait';

interface SanctuaryTabProps {
  state: GameState;
  lastSiegeReport: SiegeBattleReport | null;
  onUpgradeNode: () => void;
  onUpgradeShrine: () => void;
  onClaimBounty: (bountyId: string) => void;
  onCompleteChapter: (chapterNum: number) => void;
  onTravelToZone: (zoneId: string, switchToBattle?: boolean) => void;
  onStartKeystone: (cryptId: string) => void;
  onRunSiege: (opponentId: string) => void;
  onTriggerConvergence: () => void;
  onUpgradeConstellation: (nodeId: string) => void;
  onSwitchTab: (tab: MobileTabId) => void;
}

export const SanctuaryTab: React.FC<SanctuaryTabProps> = ({
  state,
  lastSiegeReport,
  onUpgradeNode,
  onUpgradeShrine,
  onClaimBounty,
  onCompleteChapter,
  onTravelToZone,
  onStartKeystone,
  onRunSiege,
  onTriggerConvergence,
  onUpgradeConstellation,
  onSwitchTab,
}) => {
  const [subTab, setSubTab] = useState<'haven' | 'campaign' | 'arena' | 'convergence'>('haven');
  const [cinematicUrl, setCinematicUrl] = useState<string | null>(null);
  const [cinematicTitle, setCinematicTitle] = useState<string>('');

  const mods = computeSquadModifiers(state);
  const passiveRate = computePassiveGlimmerPerSecond(state, mods);
  const nodeCost = glimmerNodeUpgradeCost(state.glimmerNodeLevel);
  const shrineCost = sanctuaryShrineUpgradeCost(state.sanctuaryShrineLevel);
  const playerPower = computeSquadPowerRating(state);
  const canPrestige = canTriggerAstralConvergence(state);
  const pendingShards = computePendingAstralShards(state);

  return (
    <div className="space-y-3 pb-4">
      {/* Sanctuary Sub-Nav */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-nexus-panel p-1.5 rounded-xl border border-nexus-border">
        {[
          { id: 'haven', label: '🏛️ Haven & Bounties' },
          { id: 'campaign', label: `📖 Manga Acts (${state.completedChapters.length}/10)` },
          { id: 'arena', label: '⚔️ Siege & Crypts' },
          { id: 'convergence', label: '🌌 Astral Convergence' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`py-1.5 px-2 rounded-lg font-semibold text-xs transition ${
              subTab === t.id
                ? 'bg-amber-400 text-slate-950 shadow'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. SANCTUARY HAVEN GENERATORS & DAILY BOUNTIES */}
      {subTab === 'haven' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Awakening Glimmer Nodes */}
            <div className="rounded-2xl bg-nexus-panel border border-cyan-400/30 p-3.5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-sm text-cyan-200 flex items-center gap-1.5">
                    <GlimmerCrystalIcon size={18} /> Awakening Glimmer Nodes
                  </h3>
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 font-mono text-xs font-bold">
                    Lv. {state.glimmerNodeLevel}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Passive Leyline crystal conduits generating{' '}
                  <strong className="text-cyan-200 font-mono">+{passiveRate.toFixed(1)} Glimmer/s</strong>{' '}
                  both online and across the Rift offline.
                </p>
              </div>
              <button
                type="button"
                onClick={onUpgradeNode}
                disabled={state.glimmer < nodeCost}
                className={`w-full py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition ${
                  state.glimmer >= nodeCost
                    ? 'bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 hover:brightness-110'
                    : 'bg-slate-900 border border-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                <span>Expand Glimmer Node</span>
                <span className="font-mono">({formatNumber(nodeCost)} Glimmer)</span>
              </button>
            </div>

            {/* Sanctuary Resonance Shrine */}
            <div className="rounded-2xl bg-nexus-panel border border-amber-400/30 p-3.5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-sm text-amber-200 flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-amber-400" /> Sanctuary Resonance Altar
                  </h3>
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-mono text-xs font-bold">
                    Rank {state.sanctuaryShrineLevel}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Grants +12% Global Glimmer & +15 Allied Nexus HP per rank, and extends Offline Cap (currently{' '}
                  <strong className="text-amber-200 font-mono">{mods.maxOfflineHours}h</strong> / 24h max).
                </p>
              </div>
              <button
                type="button"
                onClick={onUpgradeShrine}
                disabled={state.glimmer < shrineCost}
                className={`w-full py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition ${
                  state.glimmer >= shrineCost
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 hover:brightness-110'
                    : 'bg-slate-900 border border-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                <span>Consecrate Shrine</span>
                <span className="font-mono">({formatNumber(shrineCost)} Glimmer)</span>
              </button>
            </div>
          </div>

          {/* Commander Valerius Daily Bounties */}
          <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-display font-bold text-sm text-white flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-400" /> Commander Valerius · Sunspire Warboard Bounties
              </h3>
              <span className="text-[11px] text-slate-400">Rewards Glimmer & Awakening Card Packs</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {state.dailyBounties.map((b) => {
                const ready = b.progress >= b.target && !b.claimed;
                const pct = Math.min(100, (b.progress / b.target) * 100);
                return (
                  <div
                    key={b.id}
                    className="p-2.5 rounded-xl bg-nexus-card border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white">{b.description}</div>
                      <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden mt-1.5">
                        <div
                          className="h-full bg-gradient-to-r from-amber-400 to-emerald-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 mt-1">
                        {b.progress}/{b.target} · Reward: +{b.rewardGlimmer}G & +{b.rewardPacks} Pack
                      </div>
                    </div>
                    {b.claimed ? (
                      <span className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Claimed
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onClaimBounty(b.id)}
                        disabled={!ready}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                          ready
                            ? 'bg-amber-400 text-slate-950 animate-pulse'
                            : 'bg-slate-900 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Claim
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 2. SEASON 1 MANGA 10-CHAPTER STORY CAMPAIGN */}
      {subTab === 'campaign' && (
        <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-white flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-cyan-400" /> Season 1 Manga Story Arc (manga.glimmerfall.com)
            </h3>
            <span className="text-[11px] font-mono text-cyan-200">
              Cleared {state.completedChapters.length} / 10 Chapters
            </span>
          </div>

          <div className="space-y-2.5">
            {STORY_CHAPTERS.map((ch) => {
              const completed = state.completedChapters.includes(ch.number);
              const reqZone = WORLD_ZONES_BY_ID[ch.requiredZoneId];
              const reqStage = reqZone ? computeStageNumber(ch.requiredZoneId, ch.requiredWave) : 1;
              const eligible =
                !completed &&
                (state.highestStageReached >= reqStage ||
                  state.clearedZones.includes(ch.requiredZoneId));

              const rewardEnt = ch.rewardEntityId ? ENTITIES_BY_ID[ch.rewardEntityId] : null;
              const rewardRel = ch.rewardRelicId ? RELICS_BY_ID[ch.rewardRelicId] : null;

              return (
                <div
                  key={ch.id}
                  className={`p-3 rounded-xl border transition ${
                    completed
                      ? 'bg-emerald-950/20 border-emerald-400/35'
                      : eligible
                        ? 'bg-amber-500/10 border-amber-400/60'
                        : 'bg-nexus-card border-white/10'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="flex items-start gap-3">
                      <UnitPortrait
                        name={ch.bossName}
                        awkCode={ch.bossAwkCode}
                        faction={ch.factionFocus}
                        sizeClass="w-14 h-14"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display font-bold text-xs sm:text-sm text-white">
                            {ch.title}
                          </span>
                          <span className={`px-1.5 py-0.2 rounded border text-[10px] ${FACTION_BADGE_CLASSES[ch.factionFocus]}`}>
                            {ch.subtitle}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1 leading-snug">{ch.lyraIntro}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] font-mono text-amber-200">
                          <span>Reward: +{formatNumber(ch.rewardGlimmer)} Glimmer</span>
                          {rewardEnt && <span>· Champion [{rewardEnt.name}]</span>}
                          {rewardRel && <span>· Relic [{rewardRel.name}]</span>}
                          <span>· OST Unlocked</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end gap-1.5 shrink-0">
                      {ch.cinematicFile && (
                        <button
                          type="button"
                          onClick={() => {
                            setCinematicTitle(ch.title);
                            setCinematicUrl(`${CINEMATICS_BASE_URL}/${ch.cinematicFile}`);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/40 text-purple-200 text-[11px] font-semibold flex items-center gap-1"
                        >
                          <Film className="w-3.5 h-3.5" /> Watch Cutscene
                        </button>
                      )}

                      {completed ? (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold text-xs flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Cleared
                        </span>
                      ) : eligible ? (
                        <button
                          type="button"
                          onClick={() => onCompleteChapter(ch.number)}
                          className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow animate-pulse"
                        >
                          Complete Chapter!
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onTravelToZone(ch.requiredZoneId, true)}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-cyan-200 text-[11px] font-semibold"
                        >
                          Travel: {reqZone?.name} (W{ch.requiredWave})
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. ARENA PANEL: 3V3 OUTPOST SIEGE & 4 MYTHIC KEYSTONE CRYPTS */}
      {subTab === 'arena' && (
        <div className="space-y-3">
          {/* 4 Scaling Mythic Keystone Crypts */}
          <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-display font-bold text-sm text-amber-200 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-amber-400" /> 4 Scaling Mythic Keystone Crypts
              </h3>
              <span className="text-[11px] text-slate-400">45s Boss Rush · Guaranteed Relic Rank Drops</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {MYTHIC_CRYPTS.map((crypt) => {
                const best = state.highestKeystoneCleared[crypt.id] ?? 0;
                const nextTier = best + 1;
                const dropRelic = RELICS_BY_ID[crypt.featuredRelicDropId];
                return (
                  <div
                    key={crypt.id}
                    className="p-3 rounded-xl bg-nexus-card border border-white/15 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2.5">
                      <UnitPortrait
                        name={crypt.bossName}
                        awkCode={crypt.bossAwkCode}
                        faction={crypt.faction}
                        sizeClass="w-14 h-14"
                      />
                      <div className="min-w-0">
                        <div className="font-display font-bold text-xs sm:text-sm text-white">
                          {crypt.name}
                        </div>
                        <div className="text-[11px] text-amber-300">
                          Boss: {crypt.bossName} ({crypt.bossSubtitle})
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                          {crypt.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-white/10">
                      <span className="text-[10px] font-mono text-cyan-200">
                        Best: +{best} · Drops [{dropRelic?.name}]
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onStartKeystone(crypt.id);
                          onSwitchTab('battle');
                        }}
                        className="px-3 py-1 rounded-lg bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950 font-extrabold text-xs hover:brightness-110"
                      >
                        Enter Keystone +{nextTier}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3v3 Outpost Siege Ladder */}
          <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-cyan-200 flex items-center gap-1.5">
                <Swords className="w-4 h-4 text-cyan-400" /> 3v3 Outpost Siege Ladder (Caldera Monolith Clash)
              </h3>
              <span className="text-xs font-mono text-slate-300">
                Your Power: <strong className="text-white">{formatNumber(playerPower)}</strong> · Siege Honor:{' '}
                <strong className="text-amber-300">{formatNumber(state.siegeHonor)}</strong>
              </span>
            </div>

            {lastSiegeReport && (
              <div
                className={`p-3 rounded-xl border text-xs space-y-1 ${
                  lastSiegeReport.victory
                    ? 'bg-emerald-950/35 border-emerald-400/50 text-emerald-100'
                    : 'bg-rose-950/35 border-rose-400/50 text-rose-100'
                }`}
              >
                <div className="font-bold flex items-center justify-between">
                  <span>
                    {lastSiegeReport.victory ? '🏆 OUTPOST CONQUERED' : '⚔️ OUTPOST REPELLED'} vs.{' '}
                    {lastSiegeReport.opponentName}
                  </span>
                  <span className="font-mono">
                    +{formatNumber(lastSiegeReport.glimmerWon)}G · +{lastSiegeReport.honorWon} Honor
                  </span>
                </div>
                {lastSiegeReport.rounds.map((line, i) => (
                  <div key={i} className="font-mono text-[10px] text-slate-300">
                    {line}
                  </div>
                ))}
                {lastSiegeReport.unlockedTitle && (
                  <div className="text-amber-300 font-bold pt-1">
                    👑 Unlocked Seasonal Title: [{lastSiegeReport.unlockedTitle}] (+4% Global Glimmer)!
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {OUTPOST_OPPONENTS.map((opp) => {
                const defeated = state.defeatedOutposts.includes(opp.id);
                return (
                  <div
                    key={opp.id}
                    className="p-2.5 rounded-xl bg-nexus-card border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <img
                          src={FACTION_EMBLEMS[opp.faction].png}
                          alt={opp.faction}
                          className="w-4 h-4 object-contain"
                        />
                        <span className="font-bold text-xs text-white">{opp.commanderName}</span>
                        {defeated && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {opp.title} · Power Rating:{' '}
                        <strong className="font-mono text-amber-200">{formatNumber(opp.powerRating)}</strong>
                      </div>
                      {opp.seasonalTitleReward && (
                        <div className="text-[10px] text-cyan-300">
                          Title: {opp.seasonalTitleReward}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRunSiege(opp.id)}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-100 font-bold text-xs"
                    >
                      Siege 3v3
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 4. PRESTIGE LOOP: ASTRAL CONVERGENCE & CONSTELLATION SPIRES */}
      {subTab === 'convergence' && (
        <div className="space-y-3">
          <section className="rounded-2xl bg-gradient-to-br from-indigo-950/90 via-nexus-panel to-purple-950/80 border border-purple-400/40 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-extrabold text-base text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-purple-200 to-amber-200 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-purple-300" /> Astral Convergence (Nexus Shattering)
                </h3>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                  Available at <strong>Stage 50+</strong> or <strong>Chapter 05+</strong>. Resets World Atlas zone progress and basic Glimmer generators in exchange for permanent{' '}
                  <strong className="text-purple-200">Astral Shards</strong>, while preserving all 1–99 Skills, Champions & Stars, Relics, Story Chapters, and your 322-Card Vault!
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-slate-950/70 border border-white/10 text-purple-200">
                    Current Astral Shards: {formatNumber(state.astralShards)}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-950/70 border border-white/10 text-cyan-200">
                    Convergences Completed: {state.convergenceCount}
                  </span>
                </div>
              </div>

              <div className="shrink-0 flex flex-col items-stretch sm:items-end gap-1.5">
                <div className="text-xs font-mono text-amber-200">
                  Pending Reset Yield: <strong>+{formatNumber(pendingShards)} Astral Shards</strong>
                </div>
                <button
                  type="button"
                  onClick={onTriggerConvergence}
                  disabled={!canPrestige}
                  className={`px-4 py-2 rounded-xl font-display font-extrabold text-xs transition ${
                    canPrestige
                      ? 'bg-gradient-to-r from-purple-500 via-cyan-400 to-amber-400 text-slate-950 shadow-[0_0_20px_rgba(168,85,247,0.5)] hover:brightness-110'
                      : 'bg-slate-900 border border-white/10 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {canPrestige
                    ? `Shatter Nexus (+${pendingShards} Shards)`
                    : `Locked (${state.highestStageReached}/50 Stage or Ch.05)`}
                </button>
              </div>
            </div>
          </section>

          {/* 8 Constellation Spire Nodes */}
          <section className="rounded-2xl bg-nexus-panel border border-nexus-border p-3">
            <h4 className="font-display font-bold text-sm text-white mb-2.5">
              Four-Spire Constellation Matrix
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {CONSTELLATION_NODES.map((node) => {
                const rank = state.constellationRanks[node.id] ?? 0;
                const cost = constellationNextCost(node.id, rank);
                const maxed = rank >= node.maxRank;
                const canBuy = !maxed && state.astralShards >= cost;

                return (
                  <div
                    key={node.id}
                    className="p-3 rounded-xl bg-nexus-card border border-white/10 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <img
                          src={FACTION_EMBLEMS[node.faction].png}
                          alt={node.faction}
                          className="w-4 h-4 object-contain"
                        />
                        <span className="font-bold text-xs text-white">{node.name}</span>
                        <span className="text-[10px] font-mono text-purple-300">
                          Rank {rank}/{node.maxRank}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">{node.description}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onUpgradeConstellation(node.id)}
                      disabled={!canBuy}
                      className={`shrink-0 px-2.5 py-1.5 rounded-lg text-xs font-bold font-mono transition ${
                        maxed
                          ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                          : canBuy
                            ? 'bg-purple-500 hover:bg-purple-400 text-white'
                            : 'bg-slate-900 text-slate-500 border border-white/5 cursor-not-allowed'
                      }`}
                    >
                      {maxed ? 'MAX' : `${cost} Shards`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Cinematic Video Modal */}
      {cinematicUrl && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-nexus-panel border border-white/20 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
              <span className="font-display font-bold text-sm text-white">{cinematicTitle}</span>
              <button
                type="button"
                onClick={() => setCinematicUrl(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <video
              src={cinematicUrl}
              controls
              autoPlay
              playsInline
              className="w-full aspect-video bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
