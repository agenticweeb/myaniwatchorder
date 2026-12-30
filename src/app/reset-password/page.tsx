"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const lockRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockRef.current) return;
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      setStatus("error");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      setStatus("error");
      return;
    }

    lockRef.current = true;
    setStatus("loading");
    setError(null);

    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setError(updateErr.message || "Reset link may have expired. Request a new one from Login.");
        setStatus("error");
      } else {
        setStatus("success");
      }
    } catch {
      setError("Unable to update password right now. Please try again.");
      setStatus("error");
    } finally {
      lockRef.current = false;
    }
  };

  return (
    <main className="min-h-dvh flex items-center justify-center px-4 py-12">
      <div className="ticket-card w-full max-w-md p-6 sm:p-8 border border-chrono-border/40 space-y-5">
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-chrono-text-muted hover:text-white">
          <ArrowLeft className="w-4 h-4" /> Back to MyAniWatchOrder
        </Link>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-chrono-primary/15 text-chrono-primary flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="page-title text-xl font-extrabold text-white">Set a new password</h1>
            <p className="text-xs text-chrono-text-dim">Choose a strong password for your account.</p>
          </div>
        </div>

        {status === "success" ? (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
              <CheckCircle2 className="w-4 h-4" /> Password updated
            </div>
            <p className="text-xs text-chrono-text-muted">Your password has been updated. You can now continue to your account.</p>
            <Link href="/account" className="btn-primary text-xs px-4 py-2 inline-flex">
              Go to Account
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="new-pw" className="text-xs font-semibold text-chrono-text-muted uppercase tracking-wider">
                New Password
              </label>
              <input
                id="new-pw"
                type="password"
                required
                minLength={6}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="input-field"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="confirm-pw" className="text-xs font-semibold text-chrono-text-muted uppercase tracking-wider">
                Confirm Password
              </label>
              <input
                id="confirm-pw"
                type="password"
                required
                minLength={6}
                maxLength={128}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repeat new password"
                className="input-field"
              />
            </div>
            {error && (
              <p role="alert" className="text-xs text-rose-400">
                {error}
              </p>
            )}
            <button type="submit" disabled={status === "loading"} className="btn-primary w-full text-sm py-2.5">
              {status === "loading" && <Loader2 className="w-4 h-4 animate-spin" />}
              {status === "loading" ? "Updating…" : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
