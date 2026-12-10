import type { ReactNode } from "react";
import { AnimatedText } from "@/components/animated-text";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6 rounded-2xl card p-8 shadow-sm">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight"><AnimatedText text={title} /></h1>
          <p className="text-sm text-zinc-500">{subtitle}</p>
        </div>
        {children}
      </div>
    </main>
  );
}
