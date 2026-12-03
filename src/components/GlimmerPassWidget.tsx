"use client";

import React, { useState } from "react";
import { useFirebaseAuth } from "../lib/firebase";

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

export interface GlimmerPassWidgetProps {
  hidden?: boolean;
  state?: unknown;
  saveState?: unknown;
  onLoadCloudSave?: (state: unknown) => void;
  onLoadCloudState?: (loaded: any) => void;
  onGrantGlimmer?: (amount: number) => void;
  onGlimmerGrant?: (amount: number) => void;
}

export const GlimmerPassWidget: React.FC<GlimmerPassWidgetProps> = ({ hidden }) => {
  const {
    firebaseUser,
    profile,
    quests,
    achievements,
    needsVerification,
    signInWithGoogle,
    registerWithEmail,
    signInWithEmail,
    resendVerificationEmail,
    refreshVerificationStatus,
    signOutFirebase,
  } = useFirebaseAuth();

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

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
      setStatusMsg(
        ok
          ? "Email verified! Cross-world quests & achievements are now synced."
          : "Not verified yet — click the link in your email first."
      );
    } catch (err: unknown) {
      setErrorMsg((err as { message?: string })?.message || "Could not refresh status.");
    } finally {
      setBusy(false);
    }
  };

  const mergedQuests = CANONICAL_QUESTS.map((q) => ({
    ...q,
    completed: quests[q.id]?.status === "completed",
  }));
  const completedCount = mergedQuests.filter((q) => q.completed).length;
  const achievementList = Object.values(achievements);
  const displayLabel =
    (typeof profile?.displayName === "string" && profile.displayName) ||
    firebaseUser?.displayName ||
    firebaseUser?.email ||
    "Wanderer";
  const levelVal = typeof profile?.globalLevel === "number" ? profile.globalLevel : 1;
  const xpVal = typeof profile?.totalXP === "number" ? profile.totalXP : 0;

  return (
    <>
      {needsVerification && !open && !hidden && (
        <div className="fixed right-4 bottom-16 z-[90] max-w-sm rounded-xl border border-amber-400/60 bg-[#120e24]/95 p-3 text-xs text-amber-100 shadow-2xl backdrop-blur-md">
          <div className="font-bold text-amber-300 mb-1">Verify Your Glimmer Pass Email</div>
          <p className="text-slate-300 mb-2">
            Verify <strong>{firebaseUser?.email}</strong> to sync quests across all 6 worlds.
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

      {!hidden && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed right-4 bottom-4 z-[80] flex items-center gap-1.5 rounded-full border border-amber-400/55 bg-[#120e24]/95 px-3.5 py-2 text-xs font-bold text-amber-200 shadow-lg hover:border-amber-300 transition cursor-pointer"
        >
          <span>✦</span>
          <span>
            {firebaseUser
              ? `Glimmer Pass (${completedCount}/${mergedQuests.length})`
              : "Glimmer Pass"}
          </span>
        </button>
      )}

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
                    <div className="text-xs font-bold text-amber-200">{displayLabel}</div>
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
                        {" "}• Lv.{levelVal} • {xpVal} XP • {achievementList.length} Achievements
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

                {needsVerification && (
                  <div className="rounded-xl border border-amber-400/50 bg-amber-400/10 p-3 text-xs">
                    <div className="font-bold text-amber-200 mb-1">Email Verification Required</div>
                    <p className="text-slate-300 mb-2">
                      Verify your email to save quests and achievements to Firestore across all 6 worlds.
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
                      {q.completed ? "Completed" : "In Progress"}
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
          </div>
        </div>
      )}
    </>
  );
};

export default GlimmerPassWidget;
