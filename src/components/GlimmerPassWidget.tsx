"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  COUNTRIES,
  IDLE_ACHIEVEMENTS,
  computeIdleScore,
  detectDefaultCountry,
  fetchIdleLeaderboard,
  getCountryMeta,
  publishIdleLeaderboard,
  saveCountryCode,
  useFirebaseAuth,
  type IdleLeaderboardEntry,
} from "../lib/firebase";
import { ENTITIES_BY_ID } from "../game/catalog/entities";
import { computePassiveGlimmerPerSecond, computeSquadModifiers } from "../game/math";
import { exportSaveString, importSaveString } from "../game/saveSystem";
import type { FactionId, GameState, SkillId } from "../types/game";

const CANONICAL_QUESTS = [
  {
    id: "manga_ch1_read",
    title: "Awakening Reader",
    description: "Read Manga Chapter 1 on www.manga.glimmerfall.online.",
    rewardLabel: "Solari Card Sleeve in TCG",
    url: "https://www.manga.glimmerfall.online/reader",
  },
  {
    id: "crypts_floor3_clear",
    title: "Delver of the Third Sanctum",
    description: "Clear Floor 3 in Crypts on www.crypts.glimmerfall.online.",
    rewardLabel: "+500 Glimmer in Idle RPG & 2D MMORPG",
    url: "https://www.crypts.glimmerfall.online",
  },
  {
    id: "tcg_arena_win",
    title: "Arena Champion",
    description: "Win 1 TCG Arena match on www.glimmerfalltcg.com.",
    rewardLabel: "Emberwing Companion Pet in 2D MMORPG",
    url: "https://www.glimmerfalltcg.com/play",
  },
];

interface GoldenToastItem {
  id: number;
  icon: string;
  title: string;
  subtitle: string;
}

export interface GlimmerPassWidgetProps {
  hidden?: boolean;
  state?: GameState;
  saveState?: GameState;
  onLoadCloudSave?: (state: GameState) => void;
  onLoadCloudState?: (loaded: GameState) => void;
  onGrantGlimmer?: (amount: number) => void;
  onGlimmerGrant?: (amount: number) => void;
}

function readLocalClaimed(uid: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(`gf_idle_claimed_rewards_${uid}`);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function writeLocalClaimed(uid: string, key: string): void {
  try {
    const cur = readLocalClaimed(uid);
    cur[key] = true;
    localStorage.setItem(`gf_idle_claimed_rewards_${uid}`, JSON.stringify(cur));
  } catch {
    // Ignore storage errors
  }
}

export const GlimmerPassWidget: React.FC<GlimmerPassWidgetProps> = ({
  hidden,
  state: stateProp,
  saveState,
  onLoadCloudSave,
  onLoadCloudState,
  onGrantGlimmer,
  onGlimmerGrant,
}) => {
  const {
    firebaseUser,
    profile,
    worldStats,
    quests,
    achievements,
    needsVerification,
    signInWithGoogle,
    registerWithEmail,
    signInWithEmail,
    resendVerificationEmail,
    refreshVerificationStatus,
    signOutFirebase,
    unlockAchievement,
    updateWorldStats,
  } = useFirebaseAuth();

  const gameState = stateProp ?? saveState;
  const grantGlimmer = onGrantGlimmer ?? onGlimmerGrant;
  const applyCloudState = onLoadCloudState ?? onLoadCloudSave;

  const [open, setOpen] = useState(false);
  const [lbOpen, setLbOpen] = useState(false);
  const [lbTab, setLbTab] = useState<"global" | "country">("global");
  const [lbRows, setLbRows] = useState<IdleLeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbError, setLbError] = useState("");
  const [countryCode, setCountryCode] = useState<string>(() => detectDefaultCountry());

  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [toasts, setToasts] = useState<GoldenToastItem[]>([]);

  const toastIdRef = useRef(1);
  const gameStateRef = useRef<GameState | undefined>(gameState);
  gameStateRef.current = gameState;
  const sessionClaimedRef = useRef<Set<string>>(new Set());
  const sessionAchRef = useRef<Set<string>>(new Set());
  const autoHydratedUidRef = useRef<string | null>(null);
  const lastCloudSyncMsRef = useRef<number>(0);

  const pushGoldenToast = useCallback((title: string, subtitle: string, icon = "✦") => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, icon, title, subtitle }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6200);
  }, []);

  // Derive live Idle metrics for Cloud Save, Achievements, and Leaderboard
  const liveMetrics = useMemo(() => {
    if (!gameState) {
      return {
        skillLevels: {} as Record<SkillId, number>,
        totalSkillLevel: 7,
        maxSkillLevel: 1,
        convergenceCount: 0,
        glimmerPerSec: 0,
        highestStage: 1,
        hasFourFactionSquad: false,
      };
    }
    const skillLevels = {} as Record<SkillId, number>;
    let totalSkillLevel = 0;
    let maxSkillLevel = 1;
    for (const [k, v] of Object.entries(gameState.skills)) {
      const lvl = Math.max(1, Math.min(99, Number(v?.level) || 1));
      skillLevels[k as SkillId] = lvl;
      totalSkillLevel += lvl;
      if (lvl > maxSkillLevel) maxSkillLevel = lvl;
    }

    const mods = computeSquadModifiers(gameState);
    const glimmerPerSec = computePassiveGlimmerPerSecond(gameState, mods);

    const activeFactions = new Set<FactionId>();
    for (const eid of gameState.squadSlots) {
      if (!eid) continue;
      const def = ENTITIES_BY_ID[eid];
      if (def?.faction) activeFactions.add(def.faction);
    }
    const hasFourFactionSquad =
      activeFactions.has("Solari") &&
      activeFactions.has("Umbri") &&
      activeFactions.has("Terra") &&
      activeFactions.has("Aether");

    return {
      skillLevels,
      totalSkillLevel,
      maxSkillLevel,
      convergenceCount: Math.max(0, Number(gameState.convergenceCount) || 0),
      glimmerPerSec: Math.round(glimmerPerSec * 10) / 10,
      highestStage: Math.max(1, Number(gameState.highestStageReached) || 1),
      hasFourFactionSquad,
    };
  }, [gameState]);

  const displayLabel =
    (typeof profile?.displayName === "string" && profile.displayName) ||
    firebaseUser?.displayName ||
    firebaseUser?.email?.split("@")[0] ||
    "Astral Steward";

  // Sync saved country from Firestore profile if user hasn't picked one locally
  useEffect(() => {
    const profileCountry = typeof profile?.countryCode === "string" ? profile.countryCode : "";
    if (profileCountry && !localStorage.getItem("gf_country_code")) {
      setCountryCode(saveCountryCode(profileCountry));
    }
  }, [profile]);

  // 1. Verified Cloud Save + Leaderboard Publisher
  const syncCloudAndLeaderboard = useCallback(
    async (manual = false) => {
      const curState = gameStateRef.current;
      if (!firebaseUser || !firebaseUser.emailVerified || !curState) return;
      try {
        const snapshot = exportSaveString(curState);
        await updateWorldStats(
          {
            saveSnapshot: snapshot,
            skillLevels: liveMetrics.skillLevels,
            totalSkillLevel: liveMetrics.totalSkillLevel,
            convergenceCount: liveMetrics.convergenceCount,
            glimmerPerSec: liveMetrics.glimmerPerSec,
            highestStage: liveMetrics.highestStage,
            countryCode,
            savedAtMs: Date.now(),
          },
          "idle"
        );
        await publishIdleLeaderboard({
          displayName: displayLabel,
          countryCode,
          totalSkillLevel: liveMetrics.totalSkillLevel,
          convergenceCount: liveMetrics.convergenceCount,
          glimmerPerSec: liveMetrics.glimmerPerSec,
          highestStage: liveMetrics.highestStage,
        });
        lastCloudSyncMsRef.current = Date.now();
        if (manual) {
          setCloudStatus("Cloud save & leaderboard synced.");
        }
      } catch {
        if (manual) {
          setCloudStatus("Cloud sync failed — please try again.");
        }
      }
    },
    [firebaseUser, updateWorldStats, liveMetrics, countryCode, displayLabel]
  );

  // Periodic background cloud sync for verified players (every 20s)
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    if (Date.now() - lastCloudSyncMsRef.current > 18_000) {
      void syncCloudAndLeaderboard(false);
    }
    const timer = window.setInterval(() => {
      void syncCloudAndLeaderboard(false);
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [firebaseUser, syncCloudAndLeaderboard]);

  // Auto-restore Cloud Save once on sign-in if local save is fresh and cloud save has progress
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !applyCloudState || !worldStats) return;
    if (autoHydratedUidRef.current === firebaseUser.uid) return;
    const snap = typeof worldStats.saveSnapshot === "string" ? worldStats.saveSnapshot : "";
    if (!snap) {
      autoHydratedUidRef.current = firebaseUser.uid;
      return;
    }
    const curState = gameStateRef.current;
    const localFresh =
      !curState ||
      (curState.totalPlayTimeMs < 10_000 &&
        curState.convergenceCount === 0 &&
        curState.highestStageReached <= 1);
    autoHydratedUidRef.current = firebaseUser.uid;
    if (localFresh) {
      const restored = importSaveString(snap, Date.now());
      if (restored) {
        applyCloudState(restored);
        pushGoldenToast(
          "Cloud Save Restored!",
          "Loaded your verified GlimmerFall Idle progress from Firestore.",
          "☁️"
        );
      }
    }
  }, [firebaseUser, worldStats, applyCloudState, pushGoldenToast]);

  const handleLoadCloudSaveManual = () => {
    const snap = typeof worldStats?.saveSnapshot === "string" ? worldStats.saveSnapshot : "";
    if (!snap || !applyCloudState) {
      setCloudStatus("No cloud save snapshot found yet.");
      return;
    }
    const restored = importSaveString(snap, Date.now());
    if (restored) {
      applyCloudState(restored);
      setCloudStatus("Cloud save loaded!");
      pushGoldenToast(
        "Cloud Save Loaded!",
        "Your Idle skills, squad, and Astral Convergences have been restored.",
        "☁️"
      );
    } else {
      setCloudStatus("Cloud save payload could not be parsed.");
    }
  };

  // 2. Auto-check Firestore users/{uid}/quests/crypts_floor3_clear -> +500 Glimmer
  useEffect(() => {
    if (!firebaseUser || !grantGlimmer) return;
    const uid = firebaseUser.uid;
    const cryptsCompleted = quests.crypts_floor3_clear?.status === "completed";
    if (!cryptsCompleted) return;

    const localClaimed = readLocalClaimed(uid);
    const cloudClaimedMap =
      (worldStats?.claimedCrossWorldRewards as Record<string, boolean> | undefined) ?? {};
    const dedupeKey = `${uid}:crypts_500_glimmer`;

    if (
      localClaimed.crypts_500_glimmer ||
      cloudClaimedMap.crypts_500_glimmer ||
      sessionClaimedRef.current.has(dedupeKey)
    ) {
      return;
    }

    sessionClaimedRef.current.add(dedupeKey);
    writeLocalClaimed(uid, "crypts_500_glimmer");
    grantGlimmer(500);
    if (firebaseUser.emailVerified) {
      void updateWorldStats(
        { claimedCrossWorldRewards: { crypts_500_glimmer: true } },
        "idle"
      );
    }
    pushGoldenToast(
      "+500 Glimmer Granted!",
      "Cross-World Reward unlocked from www.crypts.glimmerfall.online Floor 3 Clear!",
      "✦"
    );
  }, [firebaseUser, quests, worldStats, grantGlimmer, updateWorldStats, pushGoldenToast]);

  // 3. Persistent Firestore Achievements (users/{uid}/achievements/*)
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !gameState) return;
    const uid = firebaseUser.uid;

    const candidates: string[] = [];
    if (liveMetrics.maxSkillLevel >= 50) candidates.push("idle_first_skill_50");
    if (liveMetrics.maxSkillLevel >= 99) candidates.push("idle_first_skill_99");
    if (liveMetrics.convergenceCount >= 1) candidates.push("idle_first_convergence");
    if (liveMetrics.hasFourFactionSquad) candidates.push("idle_four_faction_squad");

    for (const achId of candidates) {
      const dedupeKey = `${uid}:${achId}`;
      if (achievements[achId] || sessionAchRef.current.has(dedupeKey)) continue;
      const meta = IDLE_ACHIEVEMENTS[achId];
      if (!meta) continue;
      sessionAchRef.current.add(dedupeKey);
      void unlockAchievement(meta.id, {
        title: meta.title,
        description: meta.description,
        worldId: "idle",
        tier: meta.tier,
        points: meta.points,
      }).then((newlyUnlocked) => {
        if (newlyUnlocked) {
          pushGoldenToast(
            `Achievement Unlocked: ${meta.title}`,
            `${meta.description} (+${meta.points} Glimmer Pass XP)`,
            meta.icon
          );
        }
      });
    }
  }, [firebaseUser, gameState, liveMetrics, achievements, unlockAchievement, pushGoldenToast]);

  // 4. International Convergence Leaderboard Fetcher
  const refreshLeaderboard = useCallback(async () => {
    setLbLoading(true);
    setLbError("");
    try {
      const rows = await fetchIdleLeaderboard(50);
      setLbRows(rows);
    } catch (err: unknown) {
      setLbError((err as { message?: string })?.message || "Unable to load leaderboard.");
    } finally {
      setLbLoading(false);
    }
  }, []);

  const openLeaderboard = useCallback(() => {
    setLbOpen(true);
    void refreshLeaderboard();
  }, [refreshLeaderboard]);

  const handleCountryChange = (nextCode: string) => {
    const safe = saveCountryCode(nextCode);
    setCountryCode(safe);
    if (firebaseUser?.emailVerified) {
      void publishIdleLeaderboard({
        displayName: displayLabel,
        countryCode: safe,
        totalSkillLevel: liveMetrics.totalSkillLevel,
        convergenceCount: liveMetrics.convergenceCount,
        glimmerPerSec: liveMetrics.glimmerPerSec,
        highestStage: liveMetrics.highestStage,
      }).then(() => refreshLeaderboard());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    setBusy(true);
    try {
      if (mode === "register") {
        await registerWithEmail(email.trim(), password, displayName);
        setStatusMsg("Account created! Verification email sent — check your inbox.");
      } else {
        await signInWithEmail(email.trim(), password);
        setStatusMsg("Signed in to Glimmer Pass.");
      }
      setPassword("");
    } catch (err: unknown) {
      setErrorMsg((err as { message?: string })?.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg("");
    setStatusMsg("");
    setBusy(true);
    try {
      await signInWithGoogle();
      setStatusMsg("Signed in with Google.");
    } catch (err: unknown) {
      setErrorMsg((err as { message?: string })?.message || "Google Sign-In failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setErrorMsg("");
    setStatusMsg("");
    setBusy(true);
    try {
      await resendVerificationEmail();
      setStatusMsg("Verification email resent! Check your inbox.");
    } catch (err: unknown) {
      setErrorMsg((err as { message?: string })?.message || "Could not resend verification email.");
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setErrorMsg("");
    setStatusMsg("");
    setBusy(true);
    try {
      const ok = await refreshVerificationStatus();
      if (ok) {
        void syncCloudAndLeaderboard(false);
      }
      setStatusMsg(
        ok
          ? "Email verified! Cloud save, leaderboard, quests & achievements are now synced."
          : "Not verified yet — click the link in your email first."
      );
    } catch (err: unknown) {
      setErrorMsg((err as { message?: string })?.message || "Could not refresh status.");
    } finally {
      setBusy(false);
    }
  };

  const localClaimed = firebaseUser ? readLocalClaimed(firebaseUser.uid) : {};
  const cloudClaimed =
    (worldStats?.claimedCrossWorldRewards as Record<string, boolean> | undefined) ?? {};
  const cryptsClaimed = Boolean(
    localClaimed.crypts_500_glimmer || cloudClaimed.crypts_500_glimmer
  );

  const mergedQuests = CANONICAL_QUESTS.map((q) => ({
    ...q,
    completed: quests[q.id]?.status === "completed",
    claimedInIdle: q.id === "crypts_floor3_clear" && cryptsClaimed,
  }));
  const completedCount = mergedQuests.filter((q) => q.completed).length;
  const achievementList = Object.values(achievements);
  const levelVal = typeof profile?.globalLevel === "number" ? profile.globalLevel : 1;
  const xpVal = typeof profile?.totalXP === "number" ? profile.totalXP : 0;
  const countryMeta = getCountryMeta(countryCode);
  const myScore = computeIdleScore(liveMetrics);

  const displayedLbRows =
    lbTab === "country"
      ? lbRows.filter((r) => r.countryCode === countryCode)
      : lbRows;
  const myGlobalRankIdx = firebaseUser
    ? lbRows.findIndex((r) => r.uid === firebaseUser.uid)
    : -1;
  const hasCloudSnapshot = typeof worldStats?.saveSnapshot === "string" && worldStats.saveSnapshot.length > 0;

  return (
    <>
      {/* Golden Celebration Toasts */}
      {toasts.length > 0 && (
        <div className="fixed top-16 right-3 sm:right-4 z-[140] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-24px)] sm:w-80 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="pointer-events-auto flex items-start gap-2.5 rounded-2xl border border-amber-400/80 bg-gradient-to-br from-[#1e1430]/95 to-[#2d1d0a]/95 px-3.5 py-3 text-amber-100 shadow-[0_10px_30px_rgba(0,0,0,0.65)]"
            >
              <div className="text-xl leading-none">{t.icon}</div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-amber-300">
                  GlimmerFall Milestone
                </div>
                <div className="text-xs font-extrabold text-white mt-0.5">{t.title}</div>
                <div className="text-[11px] text-amber-200/90 mt-0.5 leading-snug">{t.subtitle}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {needsVerification && !open && !lbOpen && !hidden && (
        <div className="fixed right-3 sm:right-4 bottom-28 xl:bottom-16 z-[90] max-w-sm rounded-xl border border-amber-400/60 bg-[#120e24]/95 p-3 text-xs text-amber-100 shadow-2xl backdrop-blur-md">
          <div className="font-bold text-amber-300 mb-1">Verify Your Glimmer Pass Email</div>
          <p className="text-slate-300 mb-2">
            Verify <strong>{firebaseUser?.email}</strong> to enable Cloud Saves, International Rankings, and cross-world quests.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleResend}
              className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 cursor-pointer"
            >
              Resend Email
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleRefresh}
              className="rounded-lg border border-amber-400/50 px-2.5 py-1 text-[11px] font-semibold text-amber-200 cursor-pointer"
            >
              Refresh Status
            </button>
          </div>
        </div>
      )}

      {/* Unified Bottom-Right Floating Dock */}
      {!hidden && (
        <div className="fixed right-3 sm:right-4 bottom-16 xl:bottom-4 z-[80] flex items-center gap-2">
          <button
            type="button"
            onClick={openLeaderboard}
            className="flex items-center gap-1.5 rounded-full border border-amber-400/55 bg-[#120e24]/95 px-3 py-2 text-xs font-bold text-amber-200 shadow-lg hover:border-amber-300 transition cursor-pointer"
          >
            <span>🏆</span>
            <span>Top 50</span>
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex items-center gap-1.5 rounded-full border border-amber-400/55 bg-[#120e24]/95 px-3.5 py-2 text-xs font-bold text-amber-200 shadow-lg hover:border-amber-300 transition cursor-pointer"
          >
            <span>✦</span>
            <span>
              {firebaseUser
                ? `Glimmer Pass (${completedCount}/${mergedQuests.length})`
                : "Glimmer Pass"}
            </span>
          </button>
        </div>
      )}

      {/* International Convergence Leaderboard Modal */}
      {lbOpen && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setLbOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-amber-400/40 bg-[#0d101f] p-4 sm:p-5 text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-[10px] uppercase tracking-[0.2em] text-amber-400 font-bold">
                  WWW.IDLE.GLIMMERFALL.ONLINE · LIVE FIRESTORE RANKINGS
                </div>
                <h2 className="text-lg font-extrabold text-white">
                  🏆 International Convergence Leaderboard
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLbOpen(false)}
                className="text-slate-400 hover:text-white text-xl leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setLbTab("global")}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                    lbTab === "global"
                      ? "border-amber-400 bg-amber-400/20 text-amber-200"
                      : "border-slate-700 bg-slate-900/70 text-slate-300"
                  }`}
                >
                  🌍 Global Top 50
                </button>
                <button
                  type="button"
                  onClick={() => setLbTab("country")}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                    lbTab === "country"
                      ? "border-amber-400 bg-amber-400/20 text-amber-200"
                      : "border-slate-700 bg-slate-900/70 text-slate-300"
                  }`}
                >
                  {countryMeta.flag} My Country
                </button>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={countryCode}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  className="rounded-lg border border-white/15 bg-[#14192d] px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 cursor-pointer"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void refreshLeaderboard()}
                  className="rounded-lg border border-slate-600/60 bg-slate-900/80 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:border-amber-400/60 cursor-pointer"
                >
                  ↻ Refresh
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto rounded-xl border border-slate-700/50 bg-slate-950/60">
              {lbLoading ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Loading Top 50 International Stewards...
                </div>
              ) : lbError ? (
                <div className="p-6 text-center text-xs text-rose-300">{lbError}</div>
              ) : displayedLbRows.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  {lbTab === "country"
                    ? `No verified players ranked yet for ${countryMeta.flag} ${countryMeta.name}. Claim #1!`
                    : "No verified players ranked yet. Sign in with Glimmer Pass to claim #1!"}
                </div>
              ) : (
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-700/60 bg-slate-900/80 text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="py-2 px-2.5 text-left">Rank</th>
                      <th className="py-2 px-2.5 text-left">Steward</th>
                      <th className="py-2 px-2 text-center">Total Skill</th>
                      <th className="py-2 px-2 text-center">Convergences</th>
                      <th className="py-2 px-2 text-center">Glimmer/sec</th>
                      <th className="py-2 px-2.5 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedLbRows.map((row, idx) => {
                      const rank = idx + 1;
                      const badge =
                        rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `#${rank}`;
                      const cMeta = getCountryMeta(row.countryCode);
                      const isMe = Boolean(firebaseUser && row.uid === firebaseUser.uid);
                      return (
                        <tr
                          key={row.uid}
                          className={`border-b border-slate-800/70 ${
                            isMe ? "bg-amber-400/15" : ""
                          }`}
                        >
                          <td
                            className={`py-2 px-2.5 font-extrabold whitespace-nowrap ${
                              rank <= 3 ? "text-amber-300" : "text-slate-300"
                            }`}
                          >
                            {badge}
                          </td>
                          <td className="py-2 px-2.5">
                            <span className="mr-1.5" title={cMeta.name}>
                              {cMeta.flag}
                            </span>
                            <span className={isMe ? "font-extrabold text-amber-200" : "font-semibold text-white"}>
                              {row.displayName}
                              {isMe ? " (You)" : ""}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-center font-mono font-bold text-cyan-300">
                            {row.totalSkillLevel}
                          </td>
                          <td className="py-2 px-2 text-center font-mono font-bold text-purple-300">
                            {row.convergenceCount}
                          </td>
                          <td className="py-2 px-2 text-center font-mono font-bold text-emerald-300">
                            +{row.glimmerPerSec.toFixed(1)}/s
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-extrabold text-amber-300">
                            {row.score.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pinned Player Rank / Guest CTA */}
            {firebaseUser && firebaseUser.emailVerified ? (
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                    Your International Rank
                  </div>
                  <div className="text-xs font-extrabold text-white mt-0.5">
                    {countryMeta.flag} {displayLabel} ·{" "}
                    {myGlobalRankIdx >= 0 ? `Global #${myGlobalRankIdx + 1}` : "Unranked — click Publish"}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    Total Skill {liveMetrics.totalSkillLevel} · Convergences {liveMetrics.convergenceCount} · +{liveMetrics.glimmerPerSec.toFixed(1)}/s · Score {myScore.toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void syncCloudAndLeaderboard(true).then(() => refreshLeaderboard())
                  }
                  className="rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 cursor-pointer"
                >
                  Publish Now
                </button>
              </div>
            ) : (
              <div className="mt-3 rounded-xl border border-slate-700/60 bg-slate-900/75 p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-slate-300">
                  {firebaseUser
                    ? "Verify your email in Glimmer Pass to publish your Idle progress internationally."
                    : "Playing in Guest Mode (instant localStorage save). Sign in with Glimmer Pass to rank internationally!"}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLbOpen(false);
                    setOpen(true);
                  }}
                  className="rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 cursor-pointer"
                >
                  {firebaseUser ? "Verify Account" : "Sign In / Register"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Unified Glimmer Pass Modal */}
      {open && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-2xl border border-amber-400/35 bg-[#0f1222] p-5 text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-[10px] uppercase tracking-[0.2em] text-amber-400 font-bold">
                  Unified 6-World Firebase Account
                </div>
                <h2 className="text-lg font-extrabold text-white">✦ Glimmer Pass</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-slate-400 hover:text-white text-xl leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            {firebaseUser ? (
              <div className="space-y-3 mb-4">
                <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/35 p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-amber-200">
                      {countryMeta.flag} {displayLabel}
                    </div>
                    <div className="text-[11px] text-slate-400">{firebaseUser.email}</div>
                    <div className="text-[11px] mt-1">
                      <span
                        className={
                          firebaseUser.emailVerified
                            ? "text-emerald-300 font-semibold"
                            : "text-amber-300 font-semibold"
                        }
                      >
                        {firebaseUser.emailVerified ? "✓ Verified" : "⚠ Unverified"}
                      </span>
                      <span className="text-slate-400">
                        {" "}
                        • Lv.{levelVal} • {xpVal} XP • {achievementList.length} Achievements
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void signOutFirebase()}
                    className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/10 shrink-0 cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>

                {firebaseUser.emailVerified && (
                  <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-bold text-cyan-200">
                        ☁️ Verified Cloud Save Sync
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Total Skill {liveMetrics.totalSkillLevel} · Conv. {liveMetrics.convergenceCount}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void syncCloudAndLeaderboard(true)}
                        className="flex-1 rounded-lg bg-cyan-500/20 border border-cyan-400/50 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
                      >
                        Save to Cloud
                      </button>
                      <button
                        type="button"
                        disabled={!hasCloudSnapshot}
                        onClick={handleLoadCloudSaveManual}
                        className="flex-1 rounded-lg bg-amber-500/15 border border-amber-400/40 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40 cursor-pointer"
                      >
                        Load Cloud Save
                      </button>
                    </div>
                    {cloudStatus && (
                      <div className="mt-1.5 text-[11px] text-emerald-300">{cloudStatus}</div>
                    )}
                  </div>
                )}

                {needsVerification && (
                  <div className="rounded-xl border border-amber-400/50 bg-amber-400/10 p-3 text-xs">
                    <div className="font-bold text-amber-200 mb-1">Email Verification Required</div>
                    <p className="text-slate-300 mb-2">
                      Verify your email to enable Firestore Cloud Saves, International Leaderboards, quests, and achievements.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleResend}
                        className="rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-bold text-slate-950 cursor-pointer"
                      >
                        Resend Verification Email
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleRefresh}
                        className="rounded-lg border border-amber-400/50 px-3 py-1.5 text-[11px] font-semibold text-amber-200 cursor-pointer"
                      >
                        Refresh Status
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 mb-4 rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
                <div className="text-[11px] text-slate-300">
                  Guest saves stay instant in <strong className="text-amber-200">localStorage</strong>. Sign in to sync Cloud Saves across devices and rank internationally.
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogle}
                  className="w-full rounded-xl bg-white text-slate-950 py-2.5 px-4 text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                >
                  <span>Continue with Google</span>
                </button>

                <div className="flex items-center gap-2 text-[10px] text-slate-500">
                  <span className="flex-1 h-px bg-white/10" />
                  <span>OR EMAIL &amp; PASSWORD</span>
                  <span className="flex-1 h-px bg-white/10" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-2">
                  {mode === "register" && (
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Display Name"
                      className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                    />
                  )}
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min 6 chars)"
                    className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 py-2 text-xs font-extrabold text-slate-950 disabled:opacity-50 cursor-pointer"
                  >
                    {mode === "register" ? "Create Account & Verify Email" : "Sign In"}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => setMode((m) => (m === "login" ? "register" : "login"))}
                  className="w-full text-center text-[11px] text-amber-300 hover:underline cursor-pointer"
                >
                  {mode === "login"
                    ? "New to GlimmerFall? Create a Glimmer Pass account"
                    : "Already have a Glimmer Pass? Sign in"}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openLeaderboard();
              }}
              className="w-full mb-3 rounded-xl border border-amber-400/45 bg-amber-400/10 py-2 px-3 text-xs font-extrabold text-amber-200 hover:bg-amber-400/20 cursor-pointer"
            >
              🏆 Open International Convergence Leaderboard
            </button>

            {statusMsg && <div className="mb-3 text-xs text-emerald-300">{statusMsg}</div>}
            {errorMsg && <div className="mb-3 text-xs text-rose-300">{errorMsg}</div>}

            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Cross-World Milestone Quests
            </div>
            <div className="space-y-2">
              {mergedQuests.map((q) => (
                <div
                  key={q.id}
                  className={`rounded-xl border p-3 ${
                    q.completed
                      ? "border-emerald-500/40 bg-emerald-950/20"
                      : "border-slate-700/60 bg-slate-900/70"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>
                      {q.completed ? "✅" : "✦"} {q.title}
                    </span>
                    <span className={q.completed ? "text-emerald-400" : "text-slate-400"}>
                      {q.claimedInIdle
                        ? "Claimed in Idle ✓"
                        : q.completed
                        ? "Completed"
                        : "In Progress"}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1">{q.description}</div>
                  <div className="flex items-center justify-between mt-1.5 text-[11px]">
                    <span className="text-amber-300">Reward: {q.rewardLabel}</span>
                    <a
                      href={q.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-300 hover:underline font-semibold"
                    >
                      Open &rarr;
                    </a>
                  </div>
                </div>
              ))}
            </div>

            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mt-4 mb-2">
              Idle Persistent Achievements
            </div>
            <div className="space-y-1.5">
              {Object.values(IDLE_ACHIEVEMENTS).map((ach) => {
                const unlocked = Boolean(achievements[ach.id]);
                return (
                  <div
                    key={ach.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                      unlocked
                        ? "border-amber-400/45 bg-amber-400/10"
                        : "border-slate-700/50 bg-slate-900/60"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base">{ach.icon}</span>
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-bold truncate ${
                            unlocked ? "text-amber-200" : "text-slate-200"
                          }`}
                        >
                          {ach.title}
                        </div>
                        <div className="text-[10px] text-slate-400">{ach.description}</div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold shrink-0 ${
                        unlocked ? "text-emerald-400" : "text-slate-500"
                      }`}
                    >
                      {unlocked ? `✓ +${ach.points} XP` : `+${ach.points} XP`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default GlimmerPassWidget;
