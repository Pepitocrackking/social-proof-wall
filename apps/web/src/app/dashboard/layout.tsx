import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { signOut } from "../auth-actions";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense fallback={<p className="p-8 text-sm text-zinc-500">Cargando panel…</p>}>
        <Shell>{children}</Shell>
      </Suspense>
    </div>
  );
}

async function Shell({ children }: { children: ReactNode }) {
  const org = await requireOrg();
  return (
    <>
      <header className="border-b border-violet-500/20 bg-[var(--surface)] backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
            <span className="btn-primary rounded-md px-2 py-0.5 text-xs">SPW</span>
            {org.name}
          </Link>
          <form action={signOut}>
            <button className="btn-soft rounded-md px-3 py-1 text-sm">Cerrar sesión</button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}
