export const GLIMMER_PASS_API = 'https://www.glimmerfall.online';

export interface GlimmerPassQuest {
  id: string;
  title: string;
  description: string;
  sourceWorld: string;
  sourceUrl: string;
  rewardLabel: string;
  completed?: boolean;
  completedAt?: string | null;
  rewardClaims?: Record<string, string>;
}

export interface GlimmerPassProfile {
  accountId: string;
  username: string | null;
  displayName: string;
  isGuest: boolean;
  faction: string;
  tcgLinked: boolean;
  tcgNickname: string | null;
  quests: GlimmerPassQuest[];
  completedCount: number;
  totalQuests: number;
}

export interface GlimmerPassMeResponse {
  ok: boolean;
  authenticated: boolean;
  pass: GlimmerPassProfile | null;
  quests?: GlimmerPassQuest[];
}

export async function fetchGlimmerPassMe(): Promise<GlimmerPassMeResponse | null> {
  try {
    const res = await fetch(`${GLIMMER_PASS_API}/api/pass/me`, { credentials: 'include' });
    if (!res.ok) return null;
    return (await res.json()) as GlimmerPassMeResponse;
  } catch {
    return null;
  }
}

export async function loginOrRegisterPass(
  mode: 'login' | 'register',
  username: string,
  password: string
): Promise<{ ok: boolean; error?: string; pass?: GlimmerPassProfile }> {
  const res = await fetch(`${GLIMMER_PASS_API}/api/pass/${mode}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, displayName: username }),
  });
  return (await res.json()) as { ok: boolean; error?: string; pass?: GlimmerPassProfile };
}

export async function logoutPass(): Promise<void> {
  try {
    await fetch(`${GLIMMER_PASS_API}/api/pass/logout`, { method: 'POST', credentials: 'include' });
  } catch {
    // ignore
  }
}

export async function claimIdleReward(
  questId: string
): Promise<{ ok: boolean; newlyClaimed?: boolean; reward?: { type: string; amount?: number } } | null> {
  try {
    const res = await fetch(`${GLIMMER_PASS_API}/api/pass/rewards/claim`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questId, world: 'idle' }),
    });
    if (!res.ok) return null;
    return (await res.json()) as { ok: boolean; newlyClaimed?: boolean; reward?: { type: string; amount?: number } };
  } catch {
    return null;
  }
}

export async function saveIdleCloudSnapshot(payload: unknown): Promise<boolean> {
  try {
    const res = await fetch(`${GLIMMER_PASS_API}/api/pass/saves/idle`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schemaVersion: 2, payload }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function loadIdleCloudSnapshot(): Promise<unknown | null> {
  try {
    const res = await fetch(`${GLIMMER_PASS_API}/api/pass/saves/idle`, { credentials: 'include' });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; save?: { payload?: unknown } | null };
    return data?.save?.payload ?? null;
  } catch {
    return null;
  }
}
