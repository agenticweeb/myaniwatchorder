import { create } from "zustand";
import { persist } from "zustand/middleware";
import { UserProgress } from "@/types";
import { applyEpisodeProgress } from "@/lib/progress-sync";
import {
  addToWatchlist,
  removeFromWatchlist,
  setWatchlistStatus,
  type WatchlistMap,
  type WatchlistStatus,
} from "@/lib/watchlist";

interface TimelineMetadata {
  totalEpisodes: number;
  totalEntries: number;
  title?: string;
  imageUrl?: string;
  coverColor?: string;
}

interface WatchStoreState {
  progressMap: Record<string, UserProgress>;
  watchlist: WatchlistMap;
  addWatchlist: (input: { slug: string; anilistId?: number; title: string; coverImage?: string }, status?: WatchlistStatus) => void;
  setWatchlistStatus: (slug: string, status: WatchlistStatus) => void;
  removeWatchlist: (slug: string) => void;
  replaceWatchlist: (watchlist: WatchlistMap) => void;
  // Audio Settings
  isAudioEnabled: boolean;
  toggleAudio: () => void;
  // Progress Actions
  toggleWatched: (franchiseId: string, entryId: string, episodeCount: number) => void;
  registerTimeline: (franchiseId: string, metadata: TimelineMetadata) => void;
  replaceProgressMap: (progressMap: Record<string, UserProgress>) => void;
  updateProgress: (franchiseId: string, entryId: string, episodesWatched: number, maxEpisodes: number) => void;
  rateEntry: (franchiseId: string, entryId: string, rating: number) => void;
  addNote: (franchiseId: string, entryId: string, note: string) => void;
  getProgress: (franchiseId: string) => UserProgress | null;
}

export const useWatchStore = create<WatchStoreState>()(
  persist(
    (set, get) => ({
      progressMap: {},
      watchlist: {},
      addWatchlist: (input, status) =>
        set((state) => ({
          watchlist: addToWatchlist(state.watchlist, input, new Date().toISOString(), status),
        })),
      setWatchlistStatus: (slug, status) =>
        set((state) => ({
          watchlist: setWatchlistStatus(state.watchlist, slug, status, new Date().toISOString()),
        })),
      removeWatchlist: (slug) =>
        set((state) => ({
          watchlist: removeFromWatchlist(state.watchlist, slug, new Date().toISOString()),
        })),
      replaceWatchlist: (watchlist) => set({ watchlist }),
      
      // Audio Settings Implementation
      isAudioEnabled: false, // Default to false (browser autoplay policy)
      toggleAudio: () => set((state) => ({ isAudioEnabled: !state.isAudioEnabled })),

      replaceProgressMap: (progressMap) => set({ progressMap }),

      registerTimeline: (franchiseId, metadata) => {
        set((state) => {
          const existing = state.progressMap[franchiseId];
          if (!existing) return state;
          const totalWatched = Object.values(existing.entries).reduce(
            (sum, entry) => sum + (entry.episodesWatched || 0),
            0
          );
          const typed = existing as UserProgress & { totalEntries?: number; title?: string; imageUrl?: string; coverColor?: string };
          return {
            progressMap: {
              ...state.progressMap,
              [franchiseId]: {
                ...existing,
                totalEpisodes: Math.max(existing.totalEpisodes || 0, metadata.totalEpisodes),
                totalEntries: Math.max(typed.totalEntries || 0, metadata.totalEntries),
                totalWatched,
                title: metadata.title || typed.title,
                imageUrl: metadata.imageUrl || typed.imageUrl,
                coverColor: metadata.coverColor || typed.coverColor,
              },
            },
          };
        });
      },

      getProgress: (franchiseId) => {
        return get().progressMap[franchiseId] || null;
      },

      toggleWatched: (franchiseId, entryId, episodeCount) => {
        set((state) => {
          const franchise = state.progressMap[franchiseId] || {
            franchiseId,
            entries: {},
            startedAt: new Date().toISOString(),
            lastUpdated: new Date().toISOString(),
            totalWatched: 0,
            totalEpisodes: 0,
          };

          const isWatched = !franchise.entries[entryId]?.watched;
          const episodes = episodeCount || 1;
          const oldEpisodes = franchise.entries[entryId]?.episodesWatched || 0;

          const updatedFranchise: UserProgress = {
            ...franchise,
            entries: {
              ...franchise.entries,
              [entryId]: {
                ...franchise.entries[entryId],
                watched: isWatched,
                episodesWatched: isWatched ? episodes : 0,
                maxEpisodes: episodes,
                watchedAt: isWatched ? new Date().toISOString() : undefined,
                updatedAt: new Date().toISOString(),
              },
            },
            totalWatched: Math.max(0, franchise.totalWatched - oldEpisodes + (isWatched ? episodes : 0)),
            lastUpdated: new Date().toISOString(),
          };

          return { progressMap: { ...state.progressMap, [franchiseId]: updatedFranchise } };
        });
      },

      updateProgress: (franchiseId, entryId, episodesWatched, maxEpisodes) => {
        set((state) => {
          const franchise = state.progressMap[franchiseId];
          if (!franchise) return state;

          const clamped = Math.max(0, Math.min(episodesWatched, maxEpisodes));
          const oldCount = franchise.entries[entryId]?.episodesWatched || 0;

          const updatedFranchise: UserProgress = {
            ...franchise,
            entries: {
              ...franchise.entries,
              [entryId]: applyEpisodeProgress(
                franchise.entries[entryId],
                clamped,
                maxEpisodes,
                new Date().toISOString()
              ),
            },
            totalWatched: franchise.totalWatched - oldCount + clamped,
            lastUpdated: new Date().toISOString(),
          };

          return { progressMap: { ...state.progressMap, [franchiseId]: updatedFranchise } };
        });
      },

      rateEntry: (franchiseId, entryId, rating) => {
        set((state) => {
          const franchise = state.progressMap[franchiseId];
          if (!franchise) return state;
          
          const updatedFranchise = {
            ...franchise,
            entries: {
              ...franchise.entries,
              [entryId]: {
                ...{ watched: false, episodesWatched: 0, maxEpisodes: 0 },
                ...franchise.entries[entryId],
                rating: Math.max(1, Math.min(10, rating)),
                updatedAt: new Date().toISOString(),
              },
            },
            lastUpdated: new Date().toISOString(),
          };
          return { progressMap: { ...state.progressMap, [franchiseId]: updatedFranchise } };
        });
      },

      addNote: (franchiseId, entryId, note) => {
        set((state) => {
          const franchise = state.progressMap[franchiseId];
          if (!franchise) return state;
          
          const updatedFranchise = {
            ...franchise,
            entries: {
              ...franchise.entries,
              [entryId]: {
                ...{ watched: false, episodesWatched: 0, maxEpisodes: 0 },
                ...franchise.entries[entryId],
                notes: note,
                updatedAt: new Date().toISOString(),
              },
            },
            lastUpdated: new Date().toISOString(),
          };
          return { progressMap: { ...state.progressMap, [franchiseId]: updatedFranchise } };
        });
      },
    }),
    {
      name: "myaniwatchorder-progress-v2", // LocalStorage key
    }
  )
);
