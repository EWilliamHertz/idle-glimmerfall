"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  signInWithCustomToken,
  signOut,
  updateProfile,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  onSnapshot,
  serverTimestamp,
  increment,
} from "firebase/firestore";

export type WorldId = "tcg" | "mmorpg" | "manga" | "idle" | "crypts" | "jrpg";

const PASS_SESSION_ENDPOINT = "https://www.glimmerfall.online/api/firebase/session";

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyAQRVknWk24uptdf2aZb-U5M7O-C3H1Thw",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "glimmerfall-shared.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "glimmerfall-shared",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "glimmerfall-shared.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "154285910211",
  appId: env.VITE_FIREBASE_APP_ID || "1:154285910211:web:a4f90012b5596e138ada76",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

function setSharedSessionHint(uid: string | null): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  try {
    const host = window.location.hostname || "";
    const domainAttr = host.endsWith("glimmerfall.online") ? "; domain=.glimmerfall.online" : "";
    const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
    if (uid) {
      document.cookie = `gf_fb_uid=${encodeURIComponent(uid)}${domainAttr}; path=/; max-age=2592000; SameSite=Lax${secureAttr}`;
    } else {
      document.cookie = `gf_fb_uid=${domainAttr}; path=/; max-age=0; SameSite=Lax${secureAttr}`;
      document.cookie = `gf_fb_session=${domainAttr}; path=/; max-age=0; SameSite=Lax${secureAttr}`;
    }
  } catch {}
}

async function syncBackendSessionCookie(user: User | null): Promise<void> {
  try {
    if (user) {
      const idToken = await user.getIdToken();
      await fetch(PASS_SESSION_ENDPOINT, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
    } else {
      await fetch(PASS_SESSION_ENDPOINT, {
        method: "DELETE",
        credentials: "include",
      });
    }
  } catch {
    // Non-blocking
  }
}

export async function ensureUserProfile(user: User, worldId: WorldId) {
  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);
  const baseFields = {
    displayName: user.displayName || user.email?.split("@")[0] || "Nexus Wanderer",
    email: user.email || "",
    emailVerified: Boolean(user.emailVerified),
    avatar: user.photoURL || "",
    lastSeenWorld: worldId,
    updatedAt: serverTimestamp(),
  };
  if (!snap.exists()) {
    await setDoc(
      userRef,
      {
        ...baseFields,
        globalLevel: 1,
        totalXP: 0,
        currencies: { glimmer: 0, shards: 0 },
        createdAt: serverTimestamp(),
      },
      { merge: true }
    );
  } else {
    await setDoc(userRef, baseFields, { merge: true });
  }
  return userRef;
}

export interface AchievementInput {
  title: string;
  worldId?: WorldId;
  tier?: string;
  points?: number;
}

export interface FirebaseAuthContextValue {
  firebaseUser: User | null;
  profile: Record<string, unknown> | null;
  quests: Record<string, Record<string, unknown>>;
  achievements: Record<string, Record<string, unknown>>;
  loading: boolean;
  needsVerification: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  signInWithGoogle: () => Promise<User | null>;
  registerWithEmail: (email: string, password: string, displayName?: string) => Promise<User>;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  signOutFirebase: () => Promise<void>;
  unlockAchievement: (achievementId: string, data: AchievementInput) => Promise<void>;
  updateQuestProgress: (questId: string, progress: number, target?: number, wId?: WorldId) => Promise<void>;
  completeQuest: (questId: string, wId?: WorldId, rewardGlimmer?: number) => Promise<void>;
  updateWorldStats: (stats: Record<string, unknown>, wId?: WorldId) => Promise<void>;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

export const FirebaseAuthProvider: React.FC<{ children: React.ReactNode; worldId: WorldId }> = ({
  children,
  worldId,
}) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [quests, setQuests] = useState<Record<string, Record<string, unknown>>>({});
  const [achievements, setAchievements] = useState<Record<string, Record<string, unknown>>>({});
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const params = new URLSearchParams(window.location.search);
      const ssoToken = params.get("gf_sso");
      if (ssoToken) {
        params.delete("gf_sso");
        const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}${window.location.hash}`;
        window.history.replaceState({}, "", cleanUrl);
        signInWithCustomToken(auth, ssoToken).catch(() => {});
      }
    } catch {}
  }, []);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubQuests: (() => void) | null = null;
    let unsubAch: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      unsubProfile?.();
      unsubQuests?.();
      unsubAch?.();

      setFirebaseUser(user);
      setLoading(false);

      if (!user) {
        setProfile(null);
        setQuests({});
        setAchievements({});
        setSharedSessionHint(null);
        return;
      }

      setSharedSessionHint(user.uid);
      try {
        await ensureUserProfile(user, worldId);
      } catch {}
      void syncBackendSessionCookie(user);

      unsubProfile = onSnapshot(
        doc(db, "users", user.uid),
        (snap) => setProfile(snap.exists() ? (snap.data() as Record<string, unknown>) : null),
        () => {}
      );
      unsubQuests = onSnapshot(
        collection(db, "users", user.uid, "quests"),
        (snap) => {
          const next: Record<string, Record<string, unknown>> = {};
          snap.forEach((d) => {
            next[d.id] = d.data() as Record<string, unknown>;
          });
          setQuests(next);
        },
        () => {}
      );
      unsubAch = onSnapshot(
        collection(db, "users", user.uid, "achievements"),
        (snap) => {
          const next: Record<string, Record<string, unknown>> = {};
          snap.forEach((d) => {
            next[d.id] = d.data() as Record<string, unknown>;
          });
          setAchievements(next);
        },
        () => {}
      );
    });

    return () => {
      unsubAuth();
      unsubProfile?.();
      unsubQuests?.();
      unsubAch?.();
    };
  }, [worldId]);

  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserProfile(cred.user, worldId);
      return cred.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/popup-blocked" || code === "auth/cancelled-popup-request") {
        await signInWithRedirect(auth, googleProvider);
        return null;
      }
      throw err;
    }
  }, [worldId]);

  const registerWithEmail = useCallback(
    async (email: string, password: string, displayName?: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (displayName?.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() });
      }
      await sendEmailVerification(cred.user);
      await ensureUserProfile(cred.user, worldId);
      return cred.user;
    },
    [worldId]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await ensureUserProfile(cred.user, worldId);
      return cred.user;
    },
    [worldId]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error("Not signed in.");
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const verified = Boolean(auth.currentUser.emailVerified);
    setFirebaseUser(auth.currentUser);
    if (verified) {
      await ensureUserProfile(auth.currentUser, worldId);
    }
    return verified;
  }, [worldId]);

  const signOutFirebase = useCallback(async () => {
    setSharedSessionHint(null);
    await syncBackendSessionCookie(null);
    await signOut(auth);
  }, []);

  const unlockAchievement = useCallback(
    async (achievementId: string, data: AchievementInput) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !auth.currentUser?.emailVerified) {
        throw new Error("Please verify your email address before unlocking achievements.");
      }
      await setDoc(
        doc(db, "users", uid, "achievements", achievementId),
        {
          achievementId,
          title: data.title,
          worldId: data.worldId || worldId,
          tier: data.tier || "gold",
          points: Number(data.points ?? 25),
          unlockedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await setDoc(
        doc(db, "users", uid),
        {
          totalXP: increment(Number(data.points ?? 25)),
          lastSeenWorld: data.worldId || worldId,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    },
    [worldId]
  );

  const updateQuestProgress = useCallback(
    async (questId: string, progress: number, target = 1, wId: WorldId = worldId) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !auth.currentUser?.emailVerified) {
        throw new Error("Please verify your email address before updating quests.");
      }
      const completed = progress >= target;
      await setDoc(
        doc(db, "users", uid, "quests", questId),
        {
          questId,
          worldId: wId,
          progress,
          target,
          status: completed ? "completed" : progress > 0 ? "in_progress" : "available",
          ...(completed ? { completedAt: serverTimestamp() } : {}),
          rewardClaimed: false,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    },
    [worldId]
  );

  const completeQuest = useCallback(
    async (questId: string, wId: WorldId = worldId, rewardGlimmer = 100) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !auth.currentUser?.emailVerified) {
        throw new Error("Please verify your email address before completing quests.");
      }
      await setDoc(
        doc(db, "users", uid, "quests", questId),
        {
          questId,
          worldId: wId,
          status: "completed",
          progress: 1,
          target: 1,
          completedAt: serverTimestamp(),
          rewardClaimed: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await setDoc(
        doc(db, "users", uid),
        {
          totalXP: increment(50),
          "currencies.glimmer": increment(rewardGlimmer),
          lastSeenWorld: wId,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    },
    [worldId]
  );

  const updateWorldStats = useCallback(
    async (stats: Record<string, unknown>, wId: WorldId = worldId) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !auth.currentUser?.emailVerified) return;
      await setDoc(
        doc(db, "users", uid, "stats", wId),
        {
          worldId: wId,
          ...stats,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    },
    [worldId]
  );

  return (
    <FirebaseAuthContext.Provider
      value={{
        firebaseUser,
        profile,
        quests,
        achievements,
        loading,
        needsVerification: Boolean(firebaseUser && !firebaseUser.emailVerified),
        authModalOpen,
        setAuthModalOpen,
        signInWithGoogle,
        registerWithEmail,
        signInWithEmail,
        resendVerificationEmail,
        refreshVerificationStatus,
        signOutFirebase,
        unlockAchievement,
        updateQuestProgress,
        completeQuest,
        updateWorldStats,
      }}
    >
      {children}
    </FirebaseAuthContext.Provider>
  );
};

export function useFirebaseAuth(): FirebaseAuthContextValue {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) {
    throw new Error("useFirebaseAuth must be used inside FirebaseAuthProvider");
  }
  return ctx;
}
