import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { WorldEntry, ChoiceCondition, ChoiceEffect } from './supabase';

type SavedProgress = {
  currentNodeId: string | null;
  affinities: Record<string, number>;
  inventory: string[];
};

type ReaderState = {
  activeStoryId: string | null;
  currentNodeId: string | null;
  affinities: Record<string, number>;
  inventory: string[];
  savedSessions: Record<string, SavedProgress>;
  initSession: (
    storyId: string,
    startNodeId: string,
    entries: WorldEntry[],
    forceRestart?: boolean
  ) => void;
  canChoose: (conditions: ChoiceCondition[]) => boolean;
  makeChoice: (targetNodeId: string, effects: ChoiceEffect[]) => void;
};

function buildInitialAffinities(entries: WorldEntry[]) {
  const initial: Record<string, number> = {};
  entries.forEach((e) => {
    if (e.type === 'character') {
      initial[e.id] = e.initial_affinity ?? 0;
    }
  });
  return initial;
}

export const useReaderStore = create<ReaderState>()(
  persist(
    (set, get) => ({
      activeStoryId: null,
      currentNodeId: null,
      affinities: {},
      inventory: [],
      savedSessions: {},

      initSession: (storyId, startNodeId, entries, forceRestart = false) => {
        const existing = get().savedSessions[storyId];

        if (!forceRestart && existing && existing.currentNodeId) {
          set({
            activeStoryId: storyId,
            currentNodeId: existing.currentNodeId,
            affinities: existing.affinities,
            inventory: existing.inventory,
          });
          return;
        }

        const fresh: SavedProgress = {
          currentNodeId: startNodeId,
          affinities: buildInitialAffinities(entries),
          inventory: [],
        };

        set((state) => ({
          activeStoryId: storyId,
          ...fresh,
          savedSessions: {
            ...state.savedSessions,
            [storyId]: fresh,
          },
        }));
      },

      canChoose: (conditions) => {
        const { affinities, inventory } = get();
        return conditions.every((cond) => {
          if (cond.type === 'item') {
            const hasItem = inventory.includes(cond.target_id);
            return cond.operator === 'has' ? hasItem : !hasItem;
          }
          const score = affinities[cond.target_id] ?? 0;
          const targetVal = Number(cond.value ?? 0);
          if (cond.operator === '>=') return score >= targetVal;
          if (cond.operator === '<=') return score <= targetVal;
          if (cond.operator === '>') return score > targetVal;
          if (cond.operator === '<') return score < targetVal;
          return score === targetVal;
        });
      },

      makeChoice: (targetNodeId, effects) => {
        const state = get();
        const nextAffinities = { ...state.affinities };
        let nextInventory = [...state.inventory];

        effects.forEach((eff) => {
          if (eff.type === 'affinity') {
            nextAffinities[eff.target_id] =
              (nextAffinities[eff.target_id] || 0) + Number(eff.delta || 0);
          } else if (eff.type === 'item') {
            if (eff.action === 'add') {
              if (!nextInventory.includes(eff.target_id)) {
                nextInventory.push(eff.target_id);
              }
            } else if (eff.action === 'remove') {
              nextInventory = nextInventory.filter((id) => id !== eff.target_id);
            }
          }
        });

        const updated: SavedProgress = {
          currentNodeId: targetNodeId,
          affinities: nextAffinities,
          inventory: nextInventory,
        };

        set({
          ...updated,
          savedSessions: state.activeStoryId
            ? { ...state.savedSessions, [state.activeStoryId]: updated }
            : state.savedSessions,
        });
      },
    }),
    {
      name: 'kalanaskah-reader-progress',
      partialize: (state) => ({ savedSessions: state.savedSessions }),
    }
  )
);