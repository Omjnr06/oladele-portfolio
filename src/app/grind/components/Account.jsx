"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/grind/auth-client";

export function Account({ account, canSignIn }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (!account) {
    if (!canSignIn) return null;
    return (
      <div className="mt-16 border-t border-line pt-6 font-mono text-sm text-muted">
        <Link href="/grind/login?next=%2Fgrind" className="group inline-flex h-10 items-center gap-2 rounded-md transition-[color] duration-150 hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          <span className="shrink-0">guest@grind:~$</span>
          <span className="text-fg/80 group-hover:text-accent">grind login</span>
          <span aria-hidden className="inline-block h-4 w-2 animate-pulse bg-bright/60 motion-reduce:animate-none" />
        </Link>
      </div>
    );
  }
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
