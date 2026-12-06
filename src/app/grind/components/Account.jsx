"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/grind/auth-client";

export function Account({ account }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (!account) return null;
  const handle = account.email.split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 24) || "you";

  const signOut = async () => {
    setBusy(true);
    await authClient.signOut().catch(() => {});
    router.refresh();
  };

  return (
    <div className="mt-16 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-6 font-mono text-sm text-muted">
      <span className="flex h-10 items-center gap-2">
        <span className="text-accent-2">{handle}@grind</span>:~$
        <span className="text-fg/80">signed in as {account.email}</span>
        {account.role === "owner" && <span className="text-accent">(owner)</span>}
      </span>
      <button type="button" onClick={signOut} disabled={busy}
        className="h-10 rounded-md px-2 text-muted transition-[color,transform] duration-150 hover:text-accent active:scale-[0.97] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        {busy ? "signing out…" : "sign out"}
      </button>
    </div>
  );
}
