import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { WorldEntry, ChoiceCondition, ChoiceEffect } from './supabase';

export type FontScale = 'sm' | 'base' | 'lg' | 'xl';

type HistorySnapshot = {
  nodeId: string;
  affinities: Record<string, number>;
  inventory: string[];
};

type SavedProgress = {
  currentNodeId: string | null;
  affinities: Record<string, number>;
  inventory: string[];
  history: HistorySnapshot[];
  unlockedEndings: string[];
};

type ReaderState = {
  activeStoryId: string | null;
  currentNodeId: string | null;
  affinities: Record<string, number>;
  inventory: string[];
  history: HistorySnapshot[];
  unlockedEndings: string[];
  fontSize: FontScale;
  savedSessions: Record<string, SavedProgress>;
  setFontSize: (size: FontScale) => void;
  initSession: (
    storyId: string,
    startNodeId: string,
    entries: WorldEntry[],
    forceRestart?: boolean
  ) => void;
  canChoose: (conditions: ChoiceCondition[]) => boolean;
  makeChoice: (targetNodeId: string, effects: ChoiceEffect[]) => void;
  undoChoice: () => void;
  recordEnding: (nodeId: string) => void;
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
      history: [],
      unlockedEndings: [],
      fontSize: 'base',
      savedSessions: {},

      setFontSize: (size) => set({ fontSize: size }),

      initSession: (storyId, startNodeId, entries, forceRestart = false) => {
        const existing = get().savedSessions[storyId];

        if (!forceRestart && existing && existing.currentNodeId) {
          set({
            activeStoryId: storyId,
            currentNodeId: existing.currentNodeId,
            affinities: existing.affinities || {},
            inventory: existing.inventory || [],
            history: existing.history || [],
            unlockedEndings: existing.unlockedEndings || [],
          });
          return;
        }

        // Pertahankan koleksi ending yang sudah pernah dibuka meskipun pembaca mengulang cerita
        const preservedEndings = existing?.unlockedEndings || [];
        const fresh: SavedProgress = {
          currentNodeId: startNodeId,
          affinities: buildInitialAffinities(entries),
          inventory: [],
          history: [],
          unlockedEndings: preservedEndings,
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

        const nextHistory: HistorySnapshot[] = state.currentNodeId
          ? [
              ...state.history,
              {
                nodeId: state.currentNodeId,
                affinities: { ...state.affinities },
                inventory: [...state.inventory],
              },
            ]
          : state.history;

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
          history: nextHistory,
          unlockedEndings: state.unlockedEndings,
        };

        set({
          ...updated,
          savedSessions: state.activeStoryId
            ? { ...state.savedSessions, [state.activeStoryId]: updated }
            : state.savedSessions,
        });
      },

      undoChoice: () => {
        const state = get();
        if (state.history.length === 0) return;

        const previous = state.history[state.history.length - 1];
        const remainingHistory = state.history.slice(0, -1);

        const updated: SavedProgress = {
          currentNodeId: previous.nodeId,
          affinities: previous.affinities,
          inventory: previous.inventory,
          history: remainingHistory,
          unlockedEndings: state.unlockedEndings,
        };

        set({
          ...updated,
          savedSessions: state.activeStoryId
            ? { ...state.savedSessions, [state.activeStoryId]: updated }
            : state.savedSessions,
        });
      },

      recordEnding: (nodeId) => {
        const state = get();
        if (!nodeId || state.unlockedEndings.includes(nodeId)) return;

        const nextEndings = [...state.unlockedEndings, nodeId];
        const updated: SavedProgress = {
          currentNodeId: state.currentNodeId,
          affinities: state.affinities,
          inventory: state.inventory,
          history: state.history,
          unlockedEndings: nextEndings,
        };

        set({
          unlockedEndings: nextEndings,
          savedSessions: state.activeStoryId
            ? { ...state.savedSessions, [state.activeStoryId]: updated }
            : state.savedSessions,
        });
      },
    }),
    {
      name: 'kalanaskah-reader-progress',
      partialize: (state) => ({
        savedSessions: state.savedSessions,
        fontSize: state.fontSize,
      }),
    }
  )
);