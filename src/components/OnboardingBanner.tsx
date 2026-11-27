import React from 'react';
import { Compass, ArrowRight, CheckCircle2 } from 'lucide-react';
import { LYRA_ONBOARDING_STEPS } from '../game/catalog/chapters';
import type { GameState, MobileTabId } from '../types/game';
import { UnitPortrait } from './UnitPortrait';

interface OnboardingBannerProps {
  state: GameState;
  onNavigateTab: (tab: MobileTabId) => void;
  onDismissOnboarding: () => void;
}

export const OnboardingBanner: React.FC<OnboardingBannerProps> = ({
  state,
  onNavigateTab,
  onDismissOnboarding,
}) => {
  if (state.onboardingStep >= LYRA_ONBOARDING_STEPS.length) {
    return null;
  }

  const current = LYRA_ONBOARDING_STEPS[state.onboardingStep];
  if (!current) return null;

  return (
    <div className="mb-3 rounded-2xl bg-gradient-to-r from-amber-500/15 via-slate-900/95 to-cyan-500/15 border border-amber-400/40 p-2.5 sm:p-3 flex items-center justify-between gap-3 shadow-lg">
      <div className="flex items-center gap-2.5 min-w-0">
        <UnitPortrait
          name="Luminous Guide"
          awkCode="AWK_010"
          faction="Solari"
          sizeClass="w-11 h-11"
          roundedClass="rounded-xl"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>
              {current.speaker} · Step {state.onboardingStep + 1}/{LYRA_ONBOARDING_STEPS.length}
            </span>
          </div>
          <p className="text-xs text-slate-200 leading-snug mt-0.5">{current.instruction}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {current.targetTab && (
          <button
            type="button"
            onClick={() => onNavigateTab(current.targetTab!)}
            className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 transition"
          >
            <span>Go</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onDismissOnboarding}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-white/5 text-[11px]"
          title="Skip Tutorial"
        >
          <CheckCircle2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
