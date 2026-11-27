/**
 * Cleanly abstracted Cross-Universe Glimmer Bridge (`UniverseBridge`).
 * Links a player's `glimmerfalltcg.com` & `glimmerfall.online` account JWT via `/api/auth/login`
 * and queries/syncs shared Glimmer strictly via server-authoritative ledger transactions (`/api/glimmer/balance`).
 * Client idle Glimmer is NEVER trusted directly for shared universe balance mutations without server verification.
 */

export interface UniverseAccountProfile {
  accountId: string;
  username: string;
  factionAllegiance: 'Solari' | 'Umbri' | 'Terra' | 'Aether';
  linkedPillars: {
    tcg: boolean;
    mmo: boolean;
    idle: boolean;
  };
  jwtToken: string;
}

export interface UniverseGlimmerBalance {
  sharedLedgerGlimmer: number;
  lastLedgerTxId: string;
  updatedAtIso: string;
  serverAuthoritative: true;
}

export interface UniverseBridge {
  loginWithCredentials(emailOrHandle: string, passwordOrToken: string): Promise<UniverseAccountProfile>;
  fetchSharedGlimmerBalance(jwtToken: string): Promise<UniverseGlimmerBalance>;
  disconnectAccount(): void;
  getCachedProfile(): UniverseAccountProfile | null;
}

const BRIDGE_PROFILE_KEY = 'glimmerfall_universe_profile';

class HttpUniverseBridge implements UniverseBridge {
  public getCachedProfile(): UniverseAccountProfile | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(BRIDGE_PROFILE_KEY);
      return raw ? (JSON.parse(raw) as UniverseAccountProfile) : null;
    } catch {
      return null;
    }
  }

  public async loginWithCredentials(
    emailOrHandle: string,
    passwordOrToken: string
  ): Promise<UniverseAccountProfile> {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: emailOrHandle, credential: passwordOrToken }),
    });

    if (!response.ok) {
      throw new Error(`Universe Auth unavailable (HTTP ${response.status})`);
    }

    const profile = (await response.json()) as UniverseAccountProfile;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(BRIDGE_PROFILE_KEY, JSON.stringify(profile));
    }
    return profile;
  }

  public async fetchSharedGlimmerBalance(jwtToken: string): Promise<UniverseGlimmerBalance> {
    const response = await fetch('/api/glimmer/balance', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${jwtToken}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Shared Glimmer Ledger unreachable (HTTP ${response.status})`);
    }

    return (await response.json()) as UniverseGlimmerBalance;
  }

  public disconnectAccount(): void {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(BRIDGE_PROFILE_KEY);
    }
  }
}

export const universeBridge: UniverseBridge = new HttpUniverseBridge();
