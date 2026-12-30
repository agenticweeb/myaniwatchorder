"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useWatchStore } from "@/lib/store";
import type { UserProgress } from "@/types";
import {
  mergeWatchlist,
  packProgressData,
  unpackProgressData,
  type WatchlistMap,
} from "@/lib/watchlist";
import {
  buildUpsertPayload,
  cloudIsNewer,
  createDebouncedSaver,
  mergeProgress,
  type DebouncedSaver,
} from "@/lib/progress-sync";

type ProgressMap = Record<string, UserProgress>;
type SyncSnapshot = { progressMap: ProgressMap; watchlist: WatchlistMap };

/**
 * Account sync for watch progress.
 *
 * Schema (verified live 2026-12-19): public.user_progress primary key is
 * id (= auth user id); there is NO user_id column. The on_auth_user_created
 * trigger does NOT create a row, so writes must upsert {id, ...} conflict
 * on id. (Batch 3 assumed a user_id column; PostgREST rejected it.)
 */
export function ProgressSync() {
  const progressMap = useWatchStore((state) => state.progressMap);
  const watchlist = useWatchStore((state) => state.watchlist);
  const replaceProgressMap = useWatchStore((state) => state.replaceProgressMap);
  const replaceWatchlist = useWatchStore((state) => state.replaceWatchlist);
  const [syncError, setSyncError] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const userIdRef = useRef<string | null>(null);
  const lastCloudWriteRef = useRef<number>(0);
  const saverRef = useRef<DebouncedSaver<SyncSnapshot> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    const reportError = (context: string, message: string) => {
      console.error(`[ProgressSync] ${context}: ${message}`);
      if (!cancelled) {
        setSyncError(`Progress couldn't sync to your account (${message}). It's saved on this device and will retry.`);
      }
    };

    const saveToCloud = async (userId: string, snapshot: SyncSnapshot) => {
      // Stale-tab guard: if another tab/device wrote after our last known
      // cloud write, merge with the cloud copy instead of clobbering it.
      const { data: cloudRow, error: readError } = await supabase
        .from("user_progress")
        .select("progress_data, updated_at")
        .eq("id", userId)
        .maybeSingle();
      if (readError) {
        reportError("read before save", readError.message);
        return;
      }
      let toSave = snapshot;
      if (cloudRow && cloudIsNewer(cloudRow.updated_at, lastCloudWriteRef.current)) {
        const cloud = unpackProgressData<UserProgress>(cloudRow.progress_data);
        toSave = {
          progressMap: mergeProgress(snapshot.progressMap, cloud.progressMap),
          watchlist: mergeWatchlist(snapshot.watchlist, cloud.watchlist),
        };
        if (!cancelled && userIdRef.current === userId) {
          replaceProgressMap(toSave.progressMap);
          replaceWatchlist(toSave.watchlist);
        }
      }
      const nowIso = new Date().toISOString();
      const { error } = await supabase
        .from("user_progress")
        .upsert(buildUpsertPayload(userId, packProgressData(toSave.progressMap, toSave.watchlist), nowIso), { onConflict: "id" });
      if (error) {
        reportError("upsert", error.message);
        return;
      }
      lastCloudWriteRef.current = Date.parse(nowIso);
      if (!cancelled) setSyncError(null);
    };

    saverRef.current = createDebouncedSaver<SyncSnapshot>({
      delayMs: 900,
      save: saveToCloud,
    });

    const hydrate = async () => {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (cancelled) return;
      // No session is a normal logged-out state, not a sync failure:
      // getUser() returns AuthSessionMissingError when nobody is signed in.
      const sessionMissing =
        authError?.name === "AuthSessionMissingError" ||
        /auth session missing/i.test(authError?.message ?? "");
      if (authError && !sessionMissing) reportError("getUser", authError.message);
      if (!user && !cancelled) setSyncError(null);
      const previousUserId = userIdRef.current;
      userIdRef.current = user?.id ?? null;
      if (previousUserId && previousUserId !== userIdRef.current) {
        // Account changed: any pending save belongs to the old account.
        saverRef.current?.cancel();
      }
      if (!user) {
        hydratedRef.current = true;
        return;
      }
      const { data, error } = await supabase
        .from("user_progress")
        .select("progress_data, updated_at")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        reportError("hydrate read", error.message);
        hydratedRef.current = true;
        return;
      }
      const state = useWatchStore.getState();
      const cloud = unpackProgressData<UserProgress>(data?.progress_data);
      const merged: SyncSnapshot = {
        progressMap: mergeProgress(state.progressMap, cloud.progressMap),
        watchlist: mergeWatchlist(state.watchlist, cloud.watchlist),
      };
      replaceProgressMap(merged.progressMap);
      replaceWatchlist(merged.watchlist);
      hydratedRef.current = true;
      await saveToCloud(user.id, merged);
    };

    void hydrate();
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN") void hydrate();
      if (event === "SIGNED_OUT") {
        // Drop any pending debounced save — it must never land on the
        // next account that signs in on this device.
        saverRef.current?.cancel();
        userIdRef.current = null;
        hydratedRef.current = true;
        setSyncError(null);
      }
      if (session?.user && event === "TOKEN_REFRESHED") {
        userIdRef.current = session.user.id;
      }
    });
    return () => {
      cancelled = true;
      saverRef.current?.cancel();
      listener.subscription.unsubscribe();
    };
  }, [replaceProgressMap, replaceWatchlist]);

  useEffect(() => {
    if (!hydratedRef.current || !userIdRef.current) return;
    // Capture the active user_id with the snapshot at schedule time.
    saverRef.current?.schedule(userIdRef.current, { progressMap, watchlist });
  }, [progressMap, watchlist]);

  if (!syncError) return null;
  return (
    <div
      role="status"
      className="fixed bottom-24 left-4 md:bottom-4 z-[120] max-w-[calc(100vw-2rem)] sm:max-w-sm rounded-lg border border-white/15 bg-zinc-950 px-4 py-3 text-sm font-semibold text-zinc-200 shadow-[6px_6px_0_#000]"
    >
      {syncError}
    </div>
  );
}
