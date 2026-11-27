import React, { useState } from 'react';
import { Check, Copy, Download, Link2, Upload, X } from 'lucide-react';
import { exportSaveString, importSaveString } from '../game/saveSystem';
import {
  universeBridge,
  type UniverseAccountProfile,
  type UniverseGlimmerBalance,
} from '../game/universeBridge';
import type { GameState } from '../types/game';
import { AWK_MANIFEST_URL } from '../utils/blobAssets';

interface SystemModalProps {
  state: GameState;
  onClose: () => void;
  onImportState: (newState: GameState) => void;
  onUpdateVolumes: (musicVolume: number, sfxVolume: number) => void;
}

export const SystemModal: React.FC<SystemModalProps> = ({
  state,
  onClose,
  onImportState,
  onUpdateVolumes,
}) => {
  const [importText, setImportText] = useState('');
  const [copied, setCopied] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Universe Bridge Link State
  const [profile, setProfile] = useState<UniverseAccountProfile | null>(() =>
    universeBridge.getCachedProfile()
  );
  const [bridgeHandle, setBridgeHandle] = useState('');
  const [bridgeBalance, setBridgeBalance] = useState<UniverseGlimmerBalance | null>(null);
  const [bridgeMsg, setBridgeMsg] = useState<string | null>(null);

  const handleCopyExport = () => {
    const encoded = exportSaveString(state);
    navigator.clipboard?.writeText(encoded).catch(() => {});
    setImportText(encoded);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleImport = () => {
    const parsed = importSaveString(importText);
    if (!parsed) {
      setImportStatus('Invalid backup string. Please paste a valid GFIDLE1 save code.');
      return;
    }
    onImportState(parsed);
    setImportStatus('Save backup restored and migrated to Schema v2!');
  };

  const handleBridgeConnect = async () => {
    try {
      setBridgeMsg('Connecting to GlimmerFall Universe Auth...');
      const acct = await universeBridge.loginWithCredentials(
        bridgeHandle || 'RiftWarden',
        'preview-session'
      );
      setProfile(acct);
      const bal = await universeBridge.fetchSharedGlimmerBalance(acct.jwtToken);
      setBridgeBalance(bal);
      setBridgeMsg('Connected via Server-Authoritative Ledger.');
    } catch {
      setBridgeMsg(
        'Standalone Mode active — deploy with /api/auth/login & /api/glimmer/balance for live cross-pillar ledger sync.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-nexus-panel border border-white/20 p-4 sm:p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h2 className="font-display font-bold text-base text-white">
            Sanctuary System · Save & Universe Bridge
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Audio Volume Sliders */}
        <section className="rounded-xl bg-nexus-card border border-white/10 p-3 space-y-2.5 text-xs">
          <div className="font-bold text-slate-200">Audio & Web Audio Synthesizer</div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-400 w-28">OST Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={state.musicVolume}
              onChange={(e) => onUpdateVolumes(Number(e.target.value), state.sfxVolume)}
              className="flex-1 accent-cyan-400"
            />
            <span className="font-mono w-10 text-right">
              {Math.round(state.musicVolume * 100)}%
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-400 w-28">Web Audio SFX</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={state.sfxVolume}
              onChange={(e) => onUpdateVolumes(state.musicVolume, Number(e.target.value))}
              className="flex-1 accent-amber-400"
            />
            <span className="font-mono w-10 text-right">
              {Math.round(state.sfxVolume * 100)}%
            </span>
          </div>
        </section>

        {/* Versioned Save Export / Import */}
        <section className="rounded-xl bg-nexus-card border border-white/10 p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200">
              Save Backup (Schema v{state.schemaVersion} · Auto-Saved Locally)
            </span>
            <button
              type="button"
              onClick={handleCopyExport}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-200 font-semibold flex items-center gap-1"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Export & Copy'}</span>
            </button>
          </div>

          <textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={3}
            placeholder="Paste GFIDLE1:... backup string here to restore or transfer across devices"
            className="w-full rounded-lg bg-slate-950 border border-white/15 p-2 font-mono text-[11px] text-slate-200 focus:outline-none focus:border-cyan-400"
          />

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleImport}
              disabled={!importText.trim()}
              className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold flex items-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" /> Import Save String
            </button>
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([exportSaveString(state)], { type: 'text/plain' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `glimmerfall-idle-save-${Date.now()}.txt`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Download .txt
            </button>
          </div>
          {importStatus && <div className="text-[11px] text-emerald-300">{importStatus}</div>}
        </section>

        {/* Cross-Universe Glimmer Bridge */}
        <section className="rounded-xl bg-nexus-card border border-purple-400/30 p-3 space-y-2 text-xs">
          <div className="font-bold text-purple-200 flex items-center gap-1.5">
            <Link2 className="w-4 h-4 text-purple-400" /> Cross-Universe Glimmer Bridge (TCG · Online · Idle)
          </div>
          <p className="text-[11px] text-slate-400">
            Ready to link your <code className="text-cyan-300">glimmerfalltcg.com</code> &{' '}
            <code className="text-cyan-300">glimmerfall.online</code> identity via server-authoritative JWT ledger endpoints.
          </p>

          {profile ? (
            <div className="p-2.5 rounded-lg bg-slate-950/80 border border-white/10 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">
                  Linked Warden: {profile.username} ({profile.accountId})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    universeBridge.disconnectAccount();
                    setProfile(null);
                    setBridgeBalance(null);
                  }}
                  className="text-[10px] text-rose-300 hover:underline"
                >
                  Disconnect
                </button>
              </div>
              {bridgeBalance && (
                <div className="font-mono text-[11px] text-cyan-200">
                  Shared Universe Ledger: {bridgeBalance.sharedLedgerGlimmer} Glimmer (Tx:{' '}
                  {bridgeBalance.lastLedgerTxId})
                </div>
              )}
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                type="text"
                value={bridgeHandle}
                onChange={(e) => setBridgeHandle(e.target.value)}
                placeholder="GlimmerFall Handle..."
                className="flex-1 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleBridgeConnect}
                className="px-3 py-1.5 rounded-lg bg-purple-500 hover:bg-purple-400 text-white font-bold"
              >
                Link Bridge
              </button>
            </div>
          )}
          {bridgeMsg && <div className="text-[11px] text-cyan-200">{bridgeMsg}</div>}
        </section>

        {/* Vercel Blob CDN Manifest Footer */}
        <div className="text-[10px] font-mono text-slate-500 break-all">
          CDN Store: {AWK_MANIFEST_URL}
        </div>
      </div>
    </div>
  );
};
