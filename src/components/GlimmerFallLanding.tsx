import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MousePointer2,
  Smartphone,
  Gamepad2,
  ChevronRight,
  ArrowLeft,
  Volume2,
  VolumeX,
  Sparkles,
  ExternalLink,
  Compass,
  X,
} from 'lucide-react';

export type SiteId = 'tcg' | 'idle' | 'manga' | 'mmorpg' | 'jrpg' | 'crypts';
export type ControlMode = 'equipment' | 'touch';

export interface LaunchConfig {
  siteId: SiteId;
  controlMode: ControlMode;
  audioEnabled: boolean;
}

interface GlimmerFallLandingProps {
  siteId: SiteId;
  onEnterGame: (config: LaunchConfig) => void;
}

const COOKIE_NAME = 'gf_controls';

export function readUniverseControlMode(): ControlMode {
  if (typeof window === 'undefined') return 'equipment';
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('controls');
    if (fromQuery === 'touch' || fromQuery === 'equipment') {
      writeUniverseControlMode(fromQuery);
      return fromQuery;
    }
  } catch {}
  if (typeof document !== 'undefined') {
    const match = document.cookie.match(new RegExp('(?:^|; )' + COOKIE_NAME + '=([^;]*)'));
    const val = match ? decodeURIComponent(match[1]) : null;
    if (val === 'touch' || val === 'equipment') return val;
  }
  try {
    const saved = localStorage.getItem('glimmerfall_control_mode');
    if (saved === 'touch' || saved === 'equipment') return saved;
  } catch {}
  const coarse =
    window.matchMedia?.('(pointer: coarse)')?.matches ||
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  return coarse ? 'touch' : 'equipment';
}

export function writeUniverseControlMode(mode: ControlMode): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('glimmerfall_control_mode', mode);
    localStorage.setItem('glimmerfall_touch_controls', mode === 'touch' ? '1' : '0');
  } catch {}
  try {
    const host = window.location.hostname || '';
    const domainAttr = host.endsWith('glimmerfall.online') ? '; domain=.glimmerfall.online' : '';
    const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${COOKIE_NAME}=${mode}${domainAttr}; path=/; max-age=31536000; SameSite=Lax${secureAttr}`;
    document.body.dataset.controlMode = mode;
  } catch {}
}

export function buildUniverseHref(baseUrl: string, controlMode: ControlMode): string {
  try {
    const u = new URL(baseUrl);
    u.searchParams.set('controls', controlMode);
    return u.toString();
  } catch {
    return baseUrl;
  }
}

const ASSETS = {
  logo: 'https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/logos/glimmerfall-logo-256.png',
  backdrop:
    'https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/static/hero_bg-LEXvPiF25DW4GwYAIML7yqFaTveuiz.png',
  factions: [
    { name: 'Solari', src: 'https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/factions/solari_nobg.png' },
    { name: 'Umbri', src: 'https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/factions/umbri_nobg.png' },
    { name: 'Terra', src: 'https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/factions/terra_nobg.png' },
    { name: 'Aether', src: 'https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/factions/aether_nobg.png' },
  ],
};

export const UNIVERSE_SITES: {
  id: SiteId;
  label: string;
  tag: string;
  url: string;
  description: string;
  equipmentDesc: string;
  touchDesc: string;
}[] = [
  {
    id: 'tcg',
    label: 'GlimmerFall TCG',
    tag: 'TCG & STORE',
    url: 'https://www.glimmerfalltcg.com',
    description: 'Tactical digital Battle Arena, 322-card First Edition Oracle, Deck Builder, and physical Collector Store.',
    equipmentDesc: 'Mouse & Keyboard drag-and-drop Arena board and wide Deck Builder.',
    touchDesc: 'Touch-first Arena card controls and mobile navigation bar.',
  },
  {
    id: 'mmorpg',
    label: 'GlimmerFall Online',
    tag: '2D MMORPG',
    url: 'https://www.glimmerfall.online',
    description: 'Explore 24 World Atlas zones, conquer Mythic Keystone Crypts, and battle in 3v3 Outpost Sieges.',
    equipmentDesc: 'Mouse & Keyboard hotbars. Hides on-screen Touch D-Pad.',
    touchDesc: 'On-screen Touch D-Pad navigation with mobile action buttons.',
  },
  {
    id: 'manga',
    label: 'GlimmerFall Manga',
    tag: 'SEASON 1 MANGA',
    url: 'https://www.manga.glimmerfall.online',
    description: 'Read the canonical 10-chapter Season 1 story arc with synchronized official soundtrack.',
    equipmentDesc: 'Keyboard arrow navigation & desktop wide-spread view.',
    touchDesc: 'Touch-friendly swipe & vertical scroll for tablets and phones.',
  },
  {
    id: 'idle',
    label: 'GlimmerFall Idle',
    tag: 'IDLE RPG',
    url: 'https://www.idle.glimmerfall.online',
    description: 'Command 4-faction squads, level 7 canonical skills to 99, and harvest Glimmer across the Fractured Nexus.',
    equipmentDesc: 'Mouse & Keyboard (keys 1–5 switch modules). Hides mobile touch chrome for a clean desktop HUD.',
    touchDesc: 'Touchscreen & thumb navigation optimized for iPad and mobile play.',
  },
  {
    id: 'crypts',
    label: 'GlimmerFall: Crypts',
    tag: 'ROGUELIKE',
    url: 'https://www.crypts.glimmerfall.online',
    description: 'A twin-stick roguelike dungeon crawler featuring procedural exploration, diverse champions, and fast-paced combat.',
    equipmentDesc: 'Mouse & Keyboard (WASD + Arrows/Mouse). Completely hides on-screen Touch D-Pads.',
    touchDesc: 'On-screen Touch D-Pad / Dual Virtual Sticks with thumb Rite & Flash buttons.',
  },
  {
    id: 'jrpg',
    label: 'GlimmerFall Chronicles',
    tag: 'FF-STYLE JRPG',
    url: 'https://www.jrpg.glimmerfall.online',
    description: 'Classic turn-based CTB combat, 10 canonical chapters, faction combo chains, and 322 collectible card sockets.',
    equipmentDesc: 'Keyboard movement & mouse-driven menus. Hides on-screen Touch D-Pad.',
    touchDesc: 'On-screen Touch D-Pad & tap-to-target tactical menus.',
  },
];

export const NexusSwitcherButton: React.FC<{
  currentSiteId?: SiteId;
  controlMode?: ControlMode;
  onChangeControlMode?: (mode: ControlMode) => void;
}> = ({ currentSiteId = 'idle', controlMode: controlledMode, onChangeControlMode }) => {
  const [open, setOpen] = useState(false);
  const [localMode, setLocalMode] = useState<ControlMode>(readUniverseControlMode);
  const activeMode = controlledMode ?? localMode;

  useEffect(() => {
    if (controlledMode) setLocalMode(controlledMode);
  }, [controlledMode]);

  const setMode = (mode: ControlMode) => {
    writeUniverseControlMode(mode);
    setLocalMode(mode);
    onChangeControlMode?.(mode);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-200 text-xs font-semibold transition cursor-pointer"
        title="GlimmerFall Universe Network"
      >
        <Compass className="w-3.5 h-3.5 text-amber-300" />
        <span className="hidden sm:inline">Nexus</span>
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-label="GlimmerFall Universe Network"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl max-h-[88dvh] overflow-y-auto rounded-2xl border border-amber-400/40 bg-[#0D1019] p-5 sm:p-6 text-slate-100 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4 mb-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.22em] text-amber-300 font-semibold">
                    One Fractured Nexus · Six Worlds
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-white mt-0.5">
                    GlimmerFall Universe Network
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Universe Switcher"
                  className="p-1.5 rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mb-4 rounded-xl border border-white/10 bg-white/[0.03] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-slate-300">
                  Play Mode synced across GlimmerFall realms:
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('equipment')}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      activeMode === 'equipment'
                        ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                        : 'border-white/10 bg-black/40 text-slate-300'
                    }`}
                  >
                    <MousePointer2 className="w-3.5 h-3.5 text-amber-300" />
                    <span>Equipment</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('touch')}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      activeMode === 'touch'
                        ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                        : 'border-white/10 bg-black/40 text-slate-300'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Touchscreen</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {UNIVERSE_SITES.map((site) => {
                  const isCurrent = site.id === currentSiteId;
                  return (
                    <a
                      key={site.id}
                      href={isCurrent ? '#' : buildUniverseHref(site.url, activeMode)}
                      onClick={(e) => {
                        if (isCurrent) {
                          e.preventDefault();
                          setOpen(false);
                        }
                      }}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between transition ${
                        isCurrent
                          ? 'border-amber-400/65 bg-amber-400/10'
                          : 'border-white/10 bg-white/[0.025] hover:border-amber-400/50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                            {site.tag}
                          </span>
                          {isCurrent ? (
                            <span className="text-[10px] font-semibold text-amber-200">Active</span>
                          ) : (
                            <ExternalLink className="w-3 h-3 text-slate-400" />
                          )}
                        </div>
                        <div className="font-display text-sm font-bold text-white">{site.label}</div>
                        <p className="text-xs text-slate-400 leading-snug mt-1">{site.description}</p>
                      </div>
                      <div className="mt-3 pt-2 border-t border-white/5 text-[11px] font-semibold text-amber-300 text-right">
                        {isCurrent ? 'Playing Now' : 'Launch →'}
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default function GlimmerFallLanding({ siteId, onEnterGame }: GlimmerFallLandingProps) {
  const [step, setStep] = useState<'screen1' | 'screen2'>('screen1');
  const [controlMode, setControlMode] = useState<ControlMode>(readUniverseControlMode);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);

  const currentSite = UNIVERSE_SITES.find((s) => s.id === siteId) ?? UNIVERSE_SITES[0];

  const handleLaunch = () => {
    const config: LaunchConfig = { siteId, controlMode, audioEnabled };
    writeUniverseControlMode(controlMode);
    try {
      localStorage.setItem(`glimmerfall_${siteId}_config`, JSON.stringify(config));
    } catch {}
    onEnterGame(config);
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-[#07080D] text-slate-100 select-none flex flex-col items-center justify-center px-4 py-6">
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-30 scale-105"
        style={{ backgroundImage: `url(${ASSETS.backdrop})` }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07080D]/80 via-[#07080D]/60 to-[#07080D]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(242,169,0,0.10)_0%,transparent_60%)]" />

      <AnimatePresence mode="wait">
        {step === 'screen1' ? (
          <motion.div
            key="screen-1"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16, scale: 0.98 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="relative z-10 flex w-full max-w-3xl flex-col items-center text-center"
          >
            <div className="mb-5 flex items-center gap-5">
              {ASSETS.factions.map((f) => (
                <img key={f.name} src={f.src} alt={f.name} className="h-8 w-8 object-contain opacity-85" />
              ))}
            </div>

            <img
              src={ASSETS.logo}
              alt="GlimmerFall"
              className="mb-3 w-28 h-28 sm:w-36 sm:h-36 object-contain drop-shadow-[0_0_28px_rgba(242,169,0,0.34)]"
            />

            <h1 className="font-display text-3xl sm:text-5xl font-black tracking-[0.14em] text-white mb-2">
              GLIMMER<span className="text-[#F2A900]">FALL</span>
            </h1>

            <p className="mb-7 text-xs sm:text-sm uppercase tracking-[0.28em] text-[#F2A900]/90 font-medium">
              One Fractured Nexus · Six Worlds
            </p>

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setStep('screen2')}
              className="group inline-flex items-center gap-3 rounded-xl border border-[#F2A900]/60 bg-gradient-to-b from-[#F2A900]/25 to-[#F2A900]/10 px-9 py-4 text-sm sm:text-base font-semibold tracking-[0.18em] uppercase text-[#FCE39D] shadow-[0_0_35px_rgba(242,169,0,0.22)] backdrop-blur-md transition hover:border-[#F2A900] hover:bg-[#F2A900]/25 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-[#F2A900]" />
              <span>Enter the Nexus</span>
              <ChevronRight className="h-4 w-4 text-[#F2A900] transition-transform group-hover:translate-x-1" />
            </motion.button>

            <div className="mt-10 w-full border-t border-white/10 pt-5">
              <p className="mb-3 text-[11px] uppercase tracking-[0.2em] text-slate-400">
                GlimmerFall Universe Network
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {UNIVERSE_SITES.map((site) => {
                  const isCurrent = site.id === siteId;
                  return (
                    <a
                      key={site.id}
                      href={isCurrent ? '#' : buildUniverseHref(site.url, controlMode)}
                      onClick={(e) => {
                        if (isCurrent) {
                          e.preventDefault();
                          setStep('screen2');
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs backdrop-blur-sm transition ${
                        isCurrent
                          ? 'border-[#F2A900]/65 bg-[#F2A900]/15 text-[#FCE39D]'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-[#F2A900]/50 hover:text-[#F2A900]'
                      }`}
                    >
                      <span>{site.tag}</span>
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </a>
                  );
                })}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="screen-2"
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="relative z-10 w-full max-w-xl rounded-2xl border border-[#F2A900]/30 bg-[#0D1019]/90 p-6 sm:p-8 shadow-[0_0_50px_rgba(0,0,0,0.75)] backdrop-blur-xl"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <span className="inline-block rounded-md border border-[#F2A900]/40 bg-[#F2A900]/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-widest uppercase text-[#F2A900]">
                  {currentSite.tag}
                </span>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-white">{currentSite.label}</h2>
                <p className="mt-1 text-sm text-slate-400 leading-relaxed">{currentSite.description}</p>
              </div>
              <button
                onClick={() => setStep('screen1')}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 hover:border-white/25 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            </div>

            <div className="mb-6">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#F2A900]">
                Choose Control Setup
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setControlMode('equipment')}
                  className={`flex flex-col items-start rounded-xl border p-4 text-left transition cursor-pointer ${
                    controlMode === 'equipment'
                      ? 'border-[#F2A900] bg-[#F2A900]/12 shadow-[0_0_20px_rgba(242,169,0,0.18)]'
                      : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                  }`}
                >
                  <div className="mb-2 flex items-center gap-2 text-white font-semibold">
                    <MousePointer2 className="h-4 w-4 text-[#F2A900]" />
                    <span>Equipment</span>
                  </div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 mb-1">No On-Screen D-Pad</span>
                  <p className="text-xs text-slate-300 leading-relaxed">{currentSite.equipmentDesc}</p>
                </button>

                <button
                  type="button"
                  onClick={() => setControlMode('touch')}
                  className={`flex flex-col items-start rounded-xl border p-4 text-left transition cursor-pointer ${
                    controlMode === 'touch'
                      ? 'border-[#06B6D4] bg-[#06B6D4]/12 shadow-[0_0_20px_rgba(6,182,212,0.18)]'
                      : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                  }`}
                >
                  <div className="mb-2 flex items-center gap-2 text-white font-semibold">
                    <Gamepad2 className="h-4 w-4 text-[#06B6D4]" />
                    <span>Touchscreen</span>
                  </div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 mb-1">Show Touch Controls</span>
                  <p className="text-xs text-slate-300 leading-relaxed">{currentSite.touchDesc}</p>
                </button>
              </div>
            </div>

            <div className="mb-6 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
              <div className="flex items-center gap-2.5 text-sm text-slate-200">
                {audioEnabled ? <Volume2 className="h-4 w-4 text-[#F2A900]" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
                <span>Official Soundtrack &amp; SFX</span>
              </div>
              <button
                type="button"
                onClick={() => setAudioEnabled((prev) => !prev)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  audioEnabled
                    ? 'bg-[#F2A900]/20 text-[#F2A900] border border-[#F2A900]/50'
                    : 'bg-white/5 text-slate-400 border border-white/10'
                }`}
              >
                {audioEnabled ? 'ON' : 'MUTED'}
              </button>
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleLaunch}
              className="w-full rounded-xl bg-gradient-to-r from-[#F2A900] to-[#D97706] py-3.5 text-sm font-bold uppercase tracking-[0.16em] text-[#07080D] shadow-[0_0_25px_rgba(242,169,0,0.3)] transition hover:brightness-110 cursor-pointer"
            >
              Launch {currentSite.label}
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
