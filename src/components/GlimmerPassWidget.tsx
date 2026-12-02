import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  claimIdleReward,
  fetchGlimmerPassMe,
  loadIdleCloudSnapshot,
  loginOrRegisterPass,
  logoutPass,
  saveIdleCloudSnapshot,
  type GlimmerPassMeResponse,
} from '../game/glimmerPass';
import { migrateSavePayload } from '../game/saveSystem';
import type { GameState } from '../types/game';

interface Props {
  state: GameState;
  onGrantGlimmer: (amount: number) => void;
  onLoadCloudState: (loaded: GameState) => void;
}

export const GlimmerPassWidget: React.FC<Props> = ({ state, onGrantGlimmer, onLoadCloudState }) => {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<GlimmerPassMeResponse | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const claimingRef = useRef(false);

  const checkAutoClaim = useCallback(
    async (res: GlimmerPassMeResponse | null) => {
      if (!res?.authenticated || !res.pass || claimingRef.current) return;
      const cryptsQuest = res.pass.quests.find((q) => q.id === 'crypts_floor3_clear');
      if (cryptsQuest?.completed && !cryptsQuest.rewardClaims?.idle) {
        claimingRef.current = true;
        try {
          const claim = await claimIdleReward('crypts_floor3_clear');
          if (claim?.newlyClaimed) {
            const amt = claim.reward?.amount ?? 500;
            onGrantGlimmer(amt);
            setBanner(`Glimmer Pass Reward: +${amt} Glimmer credited from Crypts Floor 3!`);
            setTimeout(() => setBanner(null), 7000);
            const updated = await fetchGlimmerPassMe();
            if (updated) setData(updated);
          }
        } finally {
          claimingRef.current = false;
        }
      }
    },
    [onGrantGlimmer]
  );

  const refresh = useCallback(async () => {
    const res = await fetchGlimmerPassMe();
    if (res) {
      setData(res);
      await checkAutoClaim(res);
    }
  }, [checkAutoClaim]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleAuth = async (mode: 'login' | 'register') => {
    setError('');
    if (!username.trim() || !password) {
      setError('Enter both username and password.');
      return;
    }
    setBusy(true);
    try {
      const res = await loginOrRegisterPass(mode, username.trim(), password);
      if (!res.ok) setError(res.error || 'Authentication failed.');
      else {
        setPassword('');
        await refresh();
      }
    } catch {
      setError('Unable to reach Glimmer Pass.');
    } finally {
      setBusy(false);
    }
  };

  const pass = data?.pass || null;
  const quests = pass?.quests || data?.quests || [];

  return (
    <>
      {banner && (
        <div className="fixed top-4 right-4 z-[90] max-w-sm rounded-xl border border-amber-400/60 bg-[#140f24]/95 px-4 py-3 text-xs font-semibold text-amber-200 shadow-2xl">
          ✦ {banner}
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          setOpen(true);
          void refresh();
        }}
        className="fixed right-4 bottom-4 z-[80] flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-[#120e24]/95 px-3.5 py-2 text-xs font-bold text-amber-200 shadow-lg hover:border-amber-300 transition"
      >
        <span>✦</span>
        <span>{pass ? `Glimmer Pass (${pass.completedCount}/${pass.totalQuests})` : 'Glimmer Pass'}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-2xl border border-amber-400/35 bg-[#0f1222] p-5 text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-extrabold text-amber-400">✦ Glimmer Pass</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-slate-400 hover:text-white text-xl leading-none"
              >
                &times;
              </button>
            </div>

            {pass ? (
              <div className="rounded-xl bg-slate-900/80 border border-emerald-500/35 p-3 mb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-amber-200">{pass.displayName}</div>
                    <div className="text-[11px] text-slate-400">
                      Signed in across .glimmerfall.online • {pass.completedCount}/{pass.totalQuests} Quests
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await logoutPass();
                      await refresh();
                    }}
                    className="px-2.5 py-1 rounded-md bg-slate-800 text-[11px] font-semibold text-slate-200 border border-slate-600/50"
                  >
                    Sign Out
                  </button>
                </div>
                <div className="flex gap-2 mt-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await saveIdleCloudSnapshot(state);
                      setBanner(ok ? 'Idle RPG save backed up to Glimmer Pass Cloud!' : 'Cloud backup failed.');
                      setTimeout(() => setBanner(null), 4000);
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-amber-200 border border-slate-600/50"
                  >
                    Cloud Backup
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const snap = await loadIdleCloudSnapshot();
                      if (snap) {
                        onLoadCloudState(migrateSavePayload(snap, Date.now()));
                        setBanner('Restored Idle RPG save from Glimmer Pass Cloud!');
                      } else {
                        setBanner('No cloud save found yet.');
                      }
                      setTimeout(() => setBanner(null), 4000);
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-sky-200 border border-slate-600/50"
                  >
                    Restore Cloud
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-900/80 border border-slate-700/60 p-3 mb-4">
                <p className="text-xs text-slate-300 mb-2.5">
                  Sign in once to sync your Glimmer Pass across all 6 worlds and claim <strong>+500 Glimmer</strong> when you clear Crypts Floor 3.
                </p>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="GlimmerFall Username"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white mb-2"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white mb-2"
                />
                {error && <div className="text-[11px] text-rose-300 mb-2">{error}</div>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAuth('login')}
                    className="flex-1 py-2 rounded-lg bg-amber-400 text-slate-950 font-bold text-xs"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAuth('register')}
                    className="flex-1 py-2 rounded-lg bg-slate-800 text-slate-100 border border-slate-600 font-bold text-xs"
                  >
                    Create ID
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {quests.map((q) => (
                <div
                  key={q.id}
                  className={`rounded-xl border p-3 ${
                    q.completed ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-slate-700/60 bg-slate-900/70'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{q.completed ? '✅' : '✦'} {q.title}</span>
                    <span className={q.completed ? 'text-emerald-400' : 'text-slate-400'}>
                      {q.completed ? 'Completed' : 'In Progress'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1">{q.description}</div>
                  <div className="flex items-center justify-between mt-1.5 text-[11px]">
                    <span className="text-amber-300">Reward: {q.rewardLabel}</span>
                    <a
                      href={q.sourceUrl}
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
