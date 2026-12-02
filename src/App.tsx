import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Castle, Hammer, Shield, Swords } from 'lucide-react';
import { BattleTab } from './components/BattleTab';
import { CodexVaultTab } from './components/CodexVaultTab';
import { OfflineModal } from './components/OfflineModal';
import { OnboardingBanner } from './components/OnboardingBanner';
import { SanctuaryTab } from './components/SanctuaryTab';
import { SkillsTab } from './components/SkillsTab';
import { SquadTab } from './components/SquadTab';
import { SystemModal } from './components/SystemModal';
import { TopHudBar } from './components/TopHudBar';
import GlimmerFallLanding, {
  type ControlMode,
  type LaunchConfig,
  readUniverseControlMode,
  writeUniverseControlMode,
} from './components/GlimmerFallLanding';
import { LYRA_ONBOARDING_STEPS } from './game/catalog/chapters';
import { MYTHIC_CRYPTS, WORLD_ZONES_BY_ID } from './game/catalog/worldAtlas';
import {
  assignEntityToSquadSlot,
  buyRelicWithGlimmer,
  castFactionAbility,
  claimDailyBounty,
  claimLeylineAnomaly,
  completeStoryChapter,
  computeOfflineCatchup,
  craftOrUpgradeRelicDirect,
  equipRelicInSlot,
  openAwakeningPack,
  performAstralConvergence,
  runOutpostSiege,
  selectWorldZone,
  simulateTick,
  startMythicKeystoneRun,
  summonChampionWithGlimmer,
  tapStrikeEnemy,
  TICK_MS,
  unlockConstellationRank,
  unlockEntityWithGlimmer,
  upgradeGlimmerNode,
  upgradeMoonOwlFamiliar,
  upgradeOwnedEntity,
  upgradeSanctuaryShrine,
  type SiegeBattleReport,
} from './game/engine';
import { loadStateFromStorage, saveStateToStorage } from './game/saveSystem';
import { GlimmerPassWidget } from './components/GlimmerPassWidget';
import type {
  FactionId,
  GameState,
  MobileTabId,
  OfflineSummary,
  PackPullResult,
  SkillId,
} from './types/game';
import { audioController } from './utils/audioController';
import { syncAwkManifestFromBlob } from './utils/blobAssets';

const NAV_TABS: Array<{
  id: MobileTabId;
  label: string;
  shortLabel: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { id: 'battle', label: 'Battle & Atlas', shortLabel: 'Battle', Icon: Swords },
  { id: 'squad', label: 'Squad & Relics', shortLabel: 'Squad', Icon: Shield },
  { id: 'skills', label: 'Skills (1–99)', shortLabel: 'Skills', Icon: Hammer },
  { id: 'sanctuary', label: 'Sanctuary & Quests', shortLabel: 'Sanctuary', Icon: Castle },
  { id: 'codex', label: 'Codex & Vault', shortLabel: 'Vault', Icon: BookOpen },
];

export const App: React.FC = () => {
  const [boot] = useState(() => {
    const loaded = loadStateFromStorage(Date.now());
    if (loaded.wasExistingSave && loaded.elapsedOfflineMs >= 45_000) {
      const caughtUp = computeOfflineCatchup(loaded.state, loaded.elapsedOfflineMs);
      return {
        initialState: caughtUp.nextState,
        offlineSummary:
          caughtUp.summary.glimmerEarned > 0 ? caughtUp.summary : null,
      };
    }
    return { initialState: loaded.state, offlineSummary: null };
  });

  const [showPortal, setShowPortal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const p = new URLSearchParams(window.location.search);
      return p.get('autostart') !== '1';
    } catch {
      return true;
    }
  });
  const [controlMode, setControlMode] = useState<ControlMode>(readUniverseControlMode);
  const [state, setState] = useState<GameState>(boot.initialState);
  const [offlineSummary, setOfflineSummary] = useState<OfflineSummary | null>(boot.offlineSummary);
  const [activeTab, setActiveTab] = useState<MobileTabId>('battle');
  const [showSystemModal, setShowSystemModal] = useState(false);
  const [lastSiegeReport, setLastSiegeReport] = useState<SiegeBattleReport | null>(null);
  const [lastOpenedPackPulls, setLastOpenedPackPulls] = useState<PackPullResult[]>([]);

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    syncAwkManifestFromBlob().catch(() => {});
  }, []);

  useEffect(() => {
    const unlock = () => {
      audioController.unlockOnUserGesture();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    audioController.configure({
      muted: state.audioMuted,
      musicVolume: state.musicVolume,
      sfxVolume: state.sfxVolume,
    });

    const activeCrypt = state.activeKeystone
      ? MYTHIC_CRYPTS.find((c) => c.id === state.activeKeystone!.cryptId)
      : null;
    const zone = WORLD_ZONES_BY_ID[state.currentZoneId];
    const desiredTrack =
      state.selectedOstOverride ??
      activeCrypt?.ostTrack ??
      zone?.ostTrack ??
      'shattered_realm_3x.m4a';
    audioController.playOstTrack(desiredTrack);
  }, [
    state.audioMuted,
    state.musicVolume,
    state.sfxVolume,
    state.selectedOstOverride,
    state.currentZoneId,
    state.activeKeystone,
  ]);

  useEffect(() => {
    let lastTime = performance.now();
    let accumulator = 0;

    const interval = window.setInterval(() => {
      const now = performance.now();
      const frameDelta = Math.min(2500, Math.max(0, now - lastTime));
      lastTime = now;
      accumulator += frameDelta;

      if (accumulator < TICK_MS) return;

      let steps = 0;
      let working = stateRef.current;
      const prevSkillSum = Object.values(working.skills).reduce((s, v) => s + v.level, 0);

      while (accumulator >= TICK_MS && steps < 25) {
        working = simulateTick(working, TICK_MS);
        accumulator -= TICK_MS;
        steps++;
      }

      const afterSkillSum = Object.values(working.skills).reduce((s, v) => s + v.level, 0);
      if (afterSkillSum > prevSkillSum) {
        audioController.playSfx('levelup');
      }

      setState(working);
    }, TICK_MS);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const saveTimer = window.setInterval(() => {
      saveStateToStorage(stateRef.current, Date.now());
    }, 4000);

    const handleBeforeUnload = () => {
      saveStateToStorage(stateRef.current, Date.now());
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.clearInterval(saveTimer);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  const handleClaimAnomaly = useCallback(() => {
    audioController.playSfx('glimmer');
    setState((prev) => claimLeylineAnomaly(prev));
  }, []);

  const handleTapEnemy = useCallback(() => {
    audioController.playSfx('hit');
    setState((prev) => tapStrikeEnemy(prev));
  }, []);

  const handleCastFactionAbility = useCallback((faction: FactionId) => {
    audioController.playSfx('rite');
    setState((prev) => castFactionAbility(prev, faction));
  }, []);

  const handleSelectZone = useCallback((zoneId: string, switchToBattle = false) => {
    audioController.playSfx('hit');
    setState((prev) => selectWorldZone(prev, zoneId));
    if (switchToBattle) setActiveTab('battle');
  }, []);

  const handleSummonChampion = useCallback(() => {
    setState((prev) => {
      const res = summonChampionWithGlimmer(prev, 90);
      if (res.summonedEntityId) {
        audioController.playSfx('levelup');
      }
      return res.nextState;
    });
  }, []);

  const handleOpenPack = useCallback((jumpToVault = false) => {
    setState((prev) => {
      const res = openAwakeningPack(prev);
      if (res.pulls.length > 0) {
        audioController.playSfx('levelup');
        setLastOpenedPackPulls(res.pulls);
        if (jumpToVault) {
          setActiveTab('codex');
        }
      }
      return res.nextState;
    });
  }, []);

  const handleRunSiege = useCallback((oppId: string) => {
    setState((prev) => {
      const res = runOutpostSiege(prev, oppId);
      setLastSiegeReport(res.report);
      audioController.playSfx(res.report.victory ? 'levelup' : 'crit');
      return res.nextState;
    });
  }, []);

  const handleConvergence = useCallback(() => {
    audioController.playSfx('prestige');
    setState((prev) => performAstralConvergence(prev));
  }, []);

  useEffect(() => {
    if (controlMode !== 'equipment' || showPortal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const map: Record<string, MobileTabId> = {
        Digit1: 'battle',
        Digit2: 'squad',
        Digit3: 'skills',
        Digit4: 'sanctuary',
        Digit5: 'codex',
      };
      const nextTab = map[e.code];
      if (nextTab) setActiveTab(nextTab);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [controlMode, showPortal]);

  const handleEnterFromPortal = useCallback((config: LaunchConfig) => {
    setControlMode(config.controlMode);
    writeUniverseControlMode(config.controlMode);
    setState((prev) => ({ ...prev, audioMuted: !config.audioEnabled }));
    if (config.audioEnabled) {
      audioController.unlockOnUserGesture();
    }
    setShowPortal(false);
  }, []);

  if (showPortal) {
    return <GlimmerFallLanding siteId="idle" onEnterGame={handleEnterFromPortal} />;
  }

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-nexus-void text-slate-100 overflow-hidden">
      <TopHudBar
        state={state}
        controlMode={controlMode}
        onChangeControlMode={(m) => {
          setControlMode(m);
          writeUniverseControlMode(m);
        }}
        onToggleMute={() => setState((s) => ({ ...s, audioMuted: !s.audioMuted }))}
        onOpenSystemModal={() => setShowSystemModal(true)}
        onSelectTab={setActiveTab}
      />

      <main className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 pt-3 pb-20 xl:pb-4 max-w-[1600px] w-full mx-auto">
        <OnboardingBanner
          state={state}
          onNavigateTab={setActiveTab}
          onDismissOnboarding={() =>
            setState((s) => ({ ...s, onboardingStep: LYRA_ONBOARDING_STEPS.length }))
          }
        />

        {/* Desktop Command Deck Navigation Strip (xl+) */}
        <div className="hidden xl:flex items-center justify-between mb-3 bg-nexus-panel/90 border border-nexus-border rounded-2xl p-1.5">
          <div className="px-3 text-xs font-display font-bold text-cyan-200">
            Live Battlefield Docked Left · Select Command Deck Module:
          </div>
          <div className="flex gap-1.5">
            {NAV_TABS.filter((t) => t.id !== 'battle').map((t) => {
              const selected = activeTab === t.id || (activeTab === 'battle' && t.id === 'squad');
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3.5 py-1.5 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition ${
                    selected
                      ? 'bg-gradient-to-r from-cyan-500 to-amber-400 text-slate-950 font-bold shadow'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <t.Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="xl:grid xl:grid-cols-12 xl:gap-4 items-start">
          {/* Left Column (Always visible on XL, visible when activeTab === 'battle' on Mobile/Tablet) */}
          <div
            className={`xl:col-span-5 ${
              activeTab === 'battle' ? 'block' : 'hidden xl:block'
            }`}
          >
            <BattleTab
              state={state}
              onClaimAnomaly={handleClaimAnomaly}
              onTapEnemy={handleTapEnemy}
              onCastFactionAbility={handleCastFactionAbility}
              onSelectZone={(zId) => handleSelectZone(zId, false)}
              onQuickOpenPack={() => handleOpenPack(true)}
            />
          </div>

          {/* Right Column on XL / Active Non-Battle Tab on Mobile */}
          <div
            className={`xl:col-span-7 ${
              activeTab !== 'battle' ? 'block' : 'hidden xl:block'
            }`}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab === 'battle' ? 'squad' : activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
              >
                {(activeTab === 'squad' || activeTab === 'battle') && (
                  <SquadTab
                    state={state}
                    onSummonChampion={handleSummonChampion}
                    onQuickOpenPack={() => handleOpenPack(true)}
                    onUnlockEntity={(id) => {
                      audioController.playSfx('levelup');
                      setState((s) => unlockEntityWithGlimmer(s, id));
                    }}
                    onUpgradeEntity={(id) => {
                      audioController.playSfx('hit');
                      setState((s) => upgradeOwnedEntity(s, id));
                    }}
                    onAssignSlot={(slot, id) => {
                      audioController.playSfx('hit');
                      setState((s) => assignEntityToSquadSlot(s, slot, id));
                    }}
                    onEquipRelic={(slot, relicId) => {
                      audioController.playSfx('glimmer');
                      setState((s) => equipRelicInSlot(s, slot, relicId));
                    }}
                    onBuyRelic={(relicId) => {
                      audioController.playSfx('levelup');
                      setState((s) => buyRelicWithGlimmer(s, relicId));
                    }}
                    onCraftRelic={(relicId) => {
                      audioController.playSfx('levelup');
                      setState((s) => craftOrUpgradeRelicDirect(s, relicId));
                    }}
                  />
                )}

                {activeTab === 'skills' && (
                  <SkillsTab
                    state={state}
                    onStartSkillAction={(skillId: SkillId, actionId: string) => {
                      audioController.playSfx('hit');
                      setState((s) => ({
                        ...s,
                        activeSkill: { skillId, actionId, progressMs: 0 },
                        onboardingStep: s.onboardingStep === 0 ? 1 : s.onboardingStep,
                      }));
                    }}
                    onStopSkillAction={() => setState((s) => ({ ...s, activeSkill: null }))}
                    onUpgradeMoonOwl={() => {
                      audioController.playSfx('levelup');
                      setState((s) => upgradeMoonOwlFamiliar(s));
                    }}
                  />
                )}

                {activeTab === 'sanctuary' && (
                  <SanctuaryTab
                    state={state}
                    lastSiegeReport={lastSiegeReport}
                    onUpgradeNode={() => {
                      audioController.playSfx('glimmer');
                      setState((s) => upgradeGlimmerNode(s));
                    }}
                    onUpgradeShrine={() => {
                      audioController.playSfx('zenith');
                      setState((s) => upgradeSanctuaryShrine(s));
                    }}
                    onClaimBounty={(bId) => {
                      audioController.playSfx('glimmer');
                      setState((s) => claimDailyBounty(s, bId));
                    }}
                    onCompleteChapter={(num) => {
                      audioController.playSfx('levelup');
                      setState((s) => completeStoryChapter(s, num));
                    }}
                    onTravelToZone={handleSelectZone}
                    onStartKeystone={(cryptId) => {
                      audioController.playSfx('rite');
                      setState((s) => startMythicKeystoneRun(s, cryptId));
                    }}
                    onRunSiege={handleRunSiege}
                    onTriggerConvergence={handleConvergence}
                    onUpgradeConstellation={(nodeId) => {
                      audioController.playSfx('glimmer');
                      setState((s) => unlockConstellationRank(s, nodeId));
                    }}
                    onSwitchTab={setActiveTab}
                  />
                )}

                {activeTab === 'codex' && (
                  <CodexVaultTab
                    state={state}
                    lastOpenedPackPulls={lastOpenedPackPulls}
                    onOpenPack={() => handleOpenPack(false)}
                    onSelectOstTrack={(track) =>
                      setState((s) => ({ ...s, selectedOstOverride: track }))
                    }
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Sticky Thumb-Friendly 5-Tab Mobile Bottom Nav (< XL) */}
      <nav className="xl:hidden fixed bottom-0 inset-x-0 z-40 bg-nexus-panel/95 backdrop-blur-lg border-t border-nexus-border px-1.5 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto">
          {NAV_TABS.map(({ id, shortLabel, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition relative ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-amber-300' : ''}`} />
                <span className="text-[10px] font-semibold leading-none">{shortLabel}</span>
                {id === 'codex' && state.awakeningPacks > 0 && (
                  <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {offlineSummary && (
        <OfflineModal summary={offlineSummary} onClose={() => setOfflineSummary(null)} />
      )}

      {showSystemModal && (
        <SystemModal
          state={state}
          onClose={() => setShowSystemModal(false)}
          onImportState={(imported) => {
            setState(imported);
            saveStateToStorage(imported, Date.now());
          }}
          onUpdateVolumes={(musicVolume, sfxVolume) =>
            setState((s) => ({ ...s, musicVolume, sfxVolume }))
          }
        />
      )}
      <GlimmerPassWidget
        state={state}
        onGrantGlimmer={(amount) =>
          setState((s) => ({
            ...s,
            glimmer: s.glimmer + amount,
            lifetimeGlimmer: s.lifetimeGlimmer + amount,
          }))
        }
        onLoadCloudState={(loaded) => {
          setState(loaded);
          saveStateToStorage(loaded, Date.now());
        }}
      />
    </div>
  );
};

export default App;
