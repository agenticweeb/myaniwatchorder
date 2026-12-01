"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const USER_STORAGE_KEYS = [
  "myaniwatchorder-progress-v2",
  "myaniwatchorder-route-snapshots-v1",
  "myaniwatchorder-taste-graph-v1",
];

export function AccountSignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const handleSignOut = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      for (const key of USER_STORAGE_KEYS) {
        try {
          localStorage.removeItem(key);
        } catch {
          /* ignore */
        }
      }
      router.replace("/");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={busy}
      className="inline-flex items-center gap-1.5 rounded-full border border-chrono-border/40 bg-white/5 px-3 py-1.5 text-xs font-semibold text-chrono-text-muted hover:text-white hover:border-chrono-border transition-colors cursor-pointer disabled:opacity-50"
    >
      <LogOut className="w-3.5 h-3.5" />
      <span>{busy ? "Signing out…" : "Logout"}</span>
    </button>
  );
}
