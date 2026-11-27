import React, { useEffect, useRef } from 'react';
import { Sparkles, Shield, Zap } from 'lucide-react';
import { ENTITIES_BY_ID } from '../game/catalog/entities';
import { FACTIONS } from '../game/catalog/factions';
import { MYTHIC_CRYPTS, WORLD_ZONES_BY_ID } from '../game/catalog/worldAtlas';
import type { FactionId, GameState } from '../types/game';
import { FACTION_EMBLEMS, OFFICIAL_LOGOS } from '../utils/blobAssets';
import { formatNumber } from '../utils/format';
import { GlimmerCrystalIcon } from './GlimmerCrystalIcon';
import { UnitPortrait } from './UnitPortrait';

interface BattleCanvasProps {
  state: GameState;
  onClaimAnomaly: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

export const BattleCanvas: React.FC<BattleCanvasProps> = ({ state, onClaimAnomaly }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zone = WORLD_ZONES_BY_ID[state.currentZoneId];
  const activeCrypt = state.activeKeystone
    ? MYTHIC_CRYPTS.find((c) => c.id === state.activeKeystone!.cryptId)
    : null;

  const biomeFaction: FactionId = activeCrypt
    ? activeCrypt.faction
    : zone?.faction ?? 'Solari';
  const factionTheme = FACTIONS[biomeFaction];
  const isZenith = state.zenithRemainingMs > 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const particles: Particle[] = Array.from({ length: 34 }, (_, idx) => ({
      x: ((idx * 97) % 100) / 100,
      y: ((idx * 53) % 100) / 100,
      vx: ((idx % 5) - 2) * 0.00025,
      vy: -0.0004 - (idx % 4) * 0.0002,
      size: 1.5 + (idx % 3) * 1.3,
      alpha: 0.25 + (idx % 5) * 0.12,
      phase: idx * 0.7,
    }));

    const render = (time: number) => {
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.floor(rect.width) || canvas.height !== Math.floor(rect.height)) {
        canvas.width = Math.max(1, Math.floor(rect.width));
        canvas.height = Math.max(1, Math.floor(rect.height));
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Faction-tinted atmospheric weather
      if (biomeFaction === 'Solari' || isZenith) {
        // Diagonal golden sunbeams
        const beamGrad = ctx.createLinearGradient(0, 0, w * 0.7, h);
        beamGrad.addColorStop(0, isZenith ? 'rgba(245, 158, 11, 0.28)' : 'rgba(245, 158, 11, 0.14)');
        beamGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(w * 0.08, 0);
        ctx.lineTo(w * 0.36, 0);
        ctx.lineTo(w * 0.68, h);
        ctx.lineTo(w * 0.32, h);
        ctx.closePath();
        ctx.fill();
      } else if (biomeFaction === 'Umbri') {
        // Abyssal Graveglass mist along floor
        const mistGrad = ctx.createLinearGradient(0, h * 0.45, 0, h);
        mistGrad.addColorStop(0, 'rgba(155, 48, 255, 0)');
        mistGrad.addColorStop(1, 'rgba(168, 85, 247, 0.22)');
        ctx.fillStyle = mistGrad;
        ctx.fillRect(0, h * 0.45, w, h * 0.55);
      } else if (biomeFaction === 'Aether') {
        // Singularity leyline arc
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const y = h * 0.52 + Math.sin(x * 0.015 + time * 0.002) * 18;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Update & draw ambient biome particles
      for (const p of particles) {
        p.x += p.vx + Math.sin(time * 0.001 + p.phase) * 0.00018;
        p.y += p.vy;
        if (p.y < -0.05) p.y = 1.05;
        if (p.x < -0.05) p.x = 1.05;
        if (p.x > 1.05) p.x = -0.05;

        const px = p.x * w;
        const py = p.y * h;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fillStyle = isZenith ? '#FDE68A' : factionTheme.primaryHex;
        ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(time * 0.003 + p.phase));
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(animId);
  }, [biomeFaction, factionTheme.primaryHex, isZenith]);

  // Enemy display info (Zone wave/boss OR Mythic Keystone Boss)
  const targetName = activeCrypt ? activeCrypt.bossName : state.activeEnemy.name;
  const targetAwk = activeCrypt ? activeCrypt.bossAwkCode : state.activeEnemy.awkCode;
  const targetCurHp = state.activeKeystone ? state.activeKeystone.bossHp : state.activeEnemy.currentHp;
  const targetMaxHp = state.activeKeystone ? state.activeKeystone.bossMaxHp : state.activeEnemy.maxHp;
  const targetHpPct = Math.max(0, Math.min(100, (targetCurHp / Math.max(1, targetMaxHp)) * 100));
  const isBossTarget = Boolean(activeCrypt || state.activeEnemy.isBoss);

  return (
    <div className="relative w-full h-56 sm:h-64 rounded-2xl overflow-hidden border border-nexus-border bg-nexus-void shadow-2xl select-none">
      {/* Subtle Hero Backdrop Parallax Layer */}
      <img
        src={OFFICIAL_LOGOS.heroBackdrop}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover opacity-25 scale-105 pointer-events-none"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 50% 20%, ${factionTheme.primaryHex}28 0%, rgba(7,9,19,0.88) 78%)`,
        }}
      />

      {/* Live 60fps Weather & Leyline Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Top Stage Banner: Zone / Wave / Keystone Timer */}
      <div className="relative z-10 flex items-center justify-between px-3 py-2 bg-slate-950/65 backdrop-blur-md border-b border-white/10 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src={FACTION_EMBLEMS[biomeFaction].png}
            alt={biomeFaction}
            className="w-4 h-4 object-contain shrink-0"
          />
          <span className="font-display font-bold text-slate-100 truncate">
            {activeCrypt
              ? `${activeCrypt.name} (+${state.activeKeystone?.keystoneLevel})`
              : zone?.name ?? 'Sanctuary Haven'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {state.activeKeystone ? (
            <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 font-mono font-semibold">
              {(state.activeKeystone.remainingMs / 1000).toFixed(1)}s
            </span>
          ) : (
            <span
              className={`px-2 py-0.5 rounded-full font-mono font-semibold border ${
                state.activeEnemy.isBoss
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'bg-slate-800/80 border-white/10 text-slate-300'
              }`}
            >
              {state.activeEnemy.isBoss ? '👑 BOSS WAVE 10/10' : `Wave ${state.currentWave}/10`}
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 font-mono">
            <Zap className="w-3 h-3" /> {formatNumber(state.displayedDps)} DPS
          </span>
        </div>
      </div>

      {/* Zenith State Banner */}
      {isZenith && (
        <div className="absolute top-10 left-1/2 -translate-x-1/2 z-20 px-3 py-0.5 rounded-full bg-amber-500/90 text-slate-950 font-display font-extrabold text-[11px] tracking-wider shadow-[0_0_20px_rgba(245,158,11,0.9)] animate-pulse">
          ☀️ ZENITH STATE ACTIVE · {(state.zenithRemainingMs / 1000).toFixed(1)}s
        </div>
      )}

      {/* Main Battlefield Stage: Left Squad & Nexus vs Right Enemy/Boss */}
      <div className="relative z-10 h-[calc(100%-38px)] flex items-center justify-between px-3 sm:px-6">
        {/* LEFT: Allied Nexus Monolith + 4-Unit Formation */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Canonical 30-HP+ Nexus Monolith */}
          <div className="flex flex-col items-center">
            <div className="relative w-10 h-14 sm:w-12 sm:h-16 rounded-xl bg-gradient-to-b from-cyan-500/25 via-slate-900 to-amber-500/20 border border-cyan-400/40 flex flex-col items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.35)]">
              <GlimmerCrystalIcon size={22} className="animate-float-gentle" />
              <span className="text-[9px] font-mono font-bold text-cyan-200 mt-0.5">NEXUS</span>
              {state.nexusShield > 0 && (
                <span className="absolute -top-1.5 -right-1.5 px-1 rounded bg-amber-400 text-slate-950 font-mono font-bold text-[9px] flex items-center">
                  <Shield className="w-2.5 h-2.5 mr-0.5" />
                  {Math.round(state.nexusShield)}
                </span>
              )}
            </div>
            <div className="w-12 sm:w-14 h-1.5 bg-slate-900 rounded-full overflow-hidden mt-1 border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-150"
                style={{
                  width: `${Math.max(0, Math.min(100, (state.nexusHp / Math.max(1, state.nexusMaxHp)) * 100))}%`,
                }}
              />
            </div>
            <span className="text-[9px] font-mono text-slate-300 mt-0.5">
              {Math.ceil(state.nexusHp)}/{state.nexusMaxHp}
            </span>
          </div>

          {/* Squad Champions */}
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
            {state.combatUnits.map((unit) => {
              const def = ENTITIES_BY_ID[unit.entityId];
              if (!def) return null;
              const hpPct = Math.max(0, Math.min(100, (unit.currentHp / Math.max(1, unit.maxHp)) * 100));
              const isFrontline = unit.slotIndex === 0;
              return (
                <div
                  key={unit.entityId}
                  className={`relative p-1 rounded-xl bg-slate-950/75 border transition-transform ${
                    isFrontline
                      ? 'border-amber-400/50 ring-1 ring-amber-400/20'
                      : 'border-white/15'
                  } ${unit.currentHp <= 0 ? 'opacity-35 grayscale' : ''}`}
                >
                  <UnitPortrait
                    name={def.name}
                    awkCode={def.awkCode}
                    faction={def.faction}
                    sizeClass="w-10 h-10 sm:w-12 sm:h-12"
                    roundedClass="rounded-lg"
                  />
                  {isFrontline && (
                    <span className="absolute -top-1.5 left-1 px-1 rounded bg-amber-500/90 text-slate-950 font-bold text-[8px] uppercase">
                      Guard
                    </span>
                  )}
                  <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden mt-1">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-100"
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CENTER: Clickable Leyline Anomaly (Active Play Bonus!) */}
        {state.leylineAnomaly && (
          <button
            type="button"
            onClick={onClaimAnomaly}
            className="z-30 group flex flex-col items-center justify-center p-2 rounded-full bg-cyan-500/20 hover:bg-cyan-400/30 active:scale-95 border-2 border-cyan-300 shadow-[0_0_24px_rgba(6,182,212,0.85)] animate-bounce transition"
            title="Tap Leyline Anomaly for bonus Glimmer & Solar Charge!"
          >
            <Sparkles className="w-5 h-5 text-amber-200" />
            <span className="text-[9px] font-mono font-extrabold text-cyan-100 whitespace-nowrap">
              +{formatNumber(state.leylineAnomaly.bonusGlimmer)}
            </span>
          </button>
        )}

        {/* RIGHT: Active Enemy / Zone Boss / Mythic Boss */}
        <div className="flex flex-col items-end">
          <div
            className={`relative p-1.5 rounded-2xl bg-slate-950/80 border-2 transition-all ${
              isBossTarget
                ? 'border-rose-500/70 shadow-[0_0_24px_rgba(244,63,94,0.4)]'
                : 'border-white/20'
            }`}
          >
            <UnitPortrait
              name={targetName}
              awkCode={targetAwk}
              faction={biomeFaction}
              sizeClass={isBossTarget ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-14 h-14 sm:w-16 sm:h-16'}
              roundedClass="rounded-xl"
            />
            {state.activeEnemy.stunnedMs > 0 && !state.activeKeystone && (
              <span className="absolute inset-0 rounded-xl bg-cyan-500/35 backdrop-blur-[1px] flex items-center justify-center text-[10px] font-extrabold text-cyan-100">
                FROZEN
              </span>
            )}
            {state.activeEnemy.isCastingBossSkill && !state.activeKeystone && (
              <span className="absolute -top-2 right-1 px-1.5 py-0.5 rounded bg-rose-600 text-white font-bold text-[9px] animate-pulse">
                CASTING!
              </span>
            )}
          </div>

          <div className="mt-1.5 w-28 sm:w-36 text-right">
            <div className="text-[11px] font-display font-bold text-slate-100 truncate">
              {targetName}
            </div>
            <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-white/15 mt-0.5">
              <div
                className={`h-full transition-all duration-100 ${
                  isBossTarget
                    ? 'bg-gradient-to-r from-rose-600 to-amber-400'
                    : 'bg-gradient-to-r from-rose-500 to-pink-400'
                }`}
                style={{ width: `${targetHpPct}%` }}
              />
            </div>
            <div className="text-[10px] font-mono text-slate-300 mt-0.5">
              {formatNumber(Math.max(0, targetCurHp))} / {formatNumber(targetMaxHp)} HP
            </div>
          </div>
        </div>
      </div>

      {/* Floating Damage, Crit, Glimmer, Overwhelm & Spell Echo Numbers */}
      <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden">
        {state.floatingTexts.map((ft) => {
          const colorCls =
            ft.kind === 'crit'
              ? 'text-amber-300 text-sm font-extrabold drop-shadow-[0_2px_6px_rgba(245,158,11,0.9)]'
              : ft.kind === 'glimmer'
                ? 'text-cyan-300 text-xs font-bold'
                : ft.kind === 'zenith'
                  ? 'text-amber-200 text-sm font-display font-extrabold'
                  : ft.kind === 'overwhelm'
                    ? 'text-emerald-300 text-xs font-extrabold'
                    : 'text-white/90 text-xs font-semibold';
          return (
            <div
              key={ft.id}
              className={`absolute font-mono -translate-x-1/2 -translate-y-1/2 transition-all duration-700 ${colorCls}`}
              style={{
                left: `${ft.xPct}%`,
                top: `${ft.yPct}%`,
              }}
            >
              {ft.text}
            </div>
          );
        })}
      </div>
    </div>
  );
};
