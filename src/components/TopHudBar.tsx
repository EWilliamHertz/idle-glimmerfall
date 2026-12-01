import React from 'react';
import { Volume2, VolumeX, Settings, Sparkles, Package } from 'lucide-react';
import { computePassiveGlimmerPerSecond, computeSquadModifiers } from '../game/math';
import type { GameState, MobileTabId } from '../types/game';
import { OFFICIAL_LOGOS } from '../utils/blobAssets';
import { formatNumber } from '../utils/format';
import { GlimmerCrystalIcon } from './GlimmerCrystalIcon';
import { NexusSwitcherButton, type ControlMode } from './GlimmerFallLanding';

interface TopHudBarProps {
  state: GameState;
  controlMode?: ControlMode;
  onChangeControlMode?: (mode: ControlMode) => void;
  onToggleMute: () => void;
  onOpenSystemModal: () => void;
  onSelectTab: (tab: MobileTabId) => void;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  state,
  controlMode,
  onChangeControlMode,
  onToggleMute,
  onOpenSystemModal,
  onSelectTab,
}) => {
  const mods = computeSquadModifiers(state);
  const glimmerPerSec = computePassiveGlimmerPerSecond(state, mods);

  return (
    <header className="shrink-0 z-30 bg-nexus-panel/95 backdrop-blur-md border-b border-nexus-border px-3 sm:px-5 py-2 flex items-center justify-between gap-2">
      {/* Brand + Player Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <img
          src={OFFICIAL_LOGOS.compact256}
          alt="GlimmerFall"
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-contain bg-slate-950/60 border border-white/10 p-0.5 shrink-0"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="font-display font-extrabold text-sm sm:text-base tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-white to-amber-200 truncate">
              GlimmerFall Idle
            </h1>
            <span className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-500/15 border border-amber-400/30 text-amber-200">
              {state.equippedTitle}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 truncate">
            Stage {state.highestStageReached} · {Object.keys(state.collectedAwkCards).length}/322 AWK Vault
          </p>
        </div>
      </div>

      {/* Currencies & Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Core Glimmer Crystal Currency */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950/85 border border-cyan-400/35 shadow-[0_0_12px_rgba(6,182,212,0.18)]">
          <GlimmerCrystalIcon size={18} />
          <div className="leading-tight">
            <div className="font-mono font-bold text-xs sm:text-sm text-cyan-100">
              {formatNumber(state.glimmer)}
            </div>
            <div className="font-mono text-[9px] text-amber-300">+{glimmerPerSec.toFixed(1)}/s</div>
          </div>
        </div>

        {/* Astral Shards (Prestige Currency) */}
        {(state.astralShards > 0 || state.convergenceCount > 0 || state.highestStageReached >= 40) && (
          <button
            type="button"
            onClick={() => onSelectTab('sanctuary')}
            className="hidden xs:flex items-center gap-1 px-2 py-1 rounded-xl bg-purple-950/60 border border-purple-400/40 text-purple-200 hover:bg-purple-900/60 transition"
            title="Astral Shards — Spend in Sanctuary Constellation Spires"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-300" />
            <span className="font-mono font-bold text-xs">{formatNumber(state.astralShards)}</span>
          </button>
        )}

        {/* Unopened Awakening Booster Packs */}
        {state.awakeningPacks > 0 && (
          <button
            type="button"
            onClick={() => onSelectTab('codex')}
            className="flex items-center gap-1 px-2 py-1 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500/30 transition animate-pulse"
            title="Open Awakening Card Packs in Codex & Vault!"
          >
            <Package className="w-3.5 h-3.5" />
            <span className="font-mono font-bold text-xs">{state.awakeningPacks}</span>
          </button>
        )}

        {/* Universe Network Switcher */}
        <NexusSwitcherButton
          currentSiteId="idle"
          controlMode={controlMode}
          onChangeControlMode={onChangeControlMode}
        />

        {/* Audio Mute Toggle */}
        <button
          type="button"
          onClick={onToggleMute}
          className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white transition"
          aria-label={state.audioMuted ? 'Unmute OST and SFX' : 'Mute OST and SFX'}
          title={state.audioMuted ? 'Unmute OST & Web Audio SFX' : 'Mute OST & Web Audio SFX'}
        >
          {state.audioMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
        </button>

        {/* System / Save / Universe Bridge Modal */}
        <button
          type="button"
          onClick={onOpenSystemModal}
          className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white transition"
          aria-label="Save, Cloud & Universe Bridge Settings"
          title="Save Backup, Universe Bridge & Blob Assets"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
