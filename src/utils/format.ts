import type { FactionId } from '../types/game';

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return Math.floor(n).toLocaleString('en-US');
}

export function formatDurationCompact(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export const FACTION_BADGE_CLASSES: Record<FactionId, string> = {
  Solari: 'border-amber-400/50 bg-amber-500/15 text-amber-300',
  Umbri: 'border-purple-400/50 bg-purple-500/15 text-purple-300',
  Terra: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300',
  Aether: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300',
};

export const FACTION_GLOW_SHADOW: Record<FactionId, string> = {
  Solari: 'shadow-[0_0_18px_rgba(245,158,11,0.32)]',
  Umbri: 'shadow-[0_0_18px_rgba(168,85,247,0.32)]',
  Terra: 'shadow-[0_0_18px_rgba(16,185,129,0.32)]',
  Aether: 'shadow-[0_0_18px_rgba(6,182,212,0.32)]',
};
