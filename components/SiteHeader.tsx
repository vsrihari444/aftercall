import type { ReactNode } from "react";
import Link from "next/link";

export function SiteHeader({ status }: { status?: ReactNode }) {
  return (
    <header className="border-b border-line/80 bg-card/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 md:px-8">
        <Link href="/" className="group block">
          <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-copper">Post-call desk</span>
          <span className="mt-0.5 block font-display text-3xl leading-none text-ink group-hover:text-pine">AfterCall</span>
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <nav className="flex items-center gap-2 text-sm">
            <Link href="/" className="rounded-full px-3 py-1.5 hover:bg-paper">
              Desk
            </Link>
            <Link href="/architecture" className="rounded-full px-3 py-1.5 hover:bg-paper">
              Architecture
            </Link>
            <a
              href="https://github.com/vsrihari444/aftercall"
              className="rounded-full px-3 py-1.5 hover:bg-paper"
              rel="noreferrer"
            >
              Source
            </a>
          </nav>
          {status}
        </div>
      </div>
    </header>
  );
}
