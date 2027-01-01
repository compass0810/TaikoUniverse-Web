"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AuthBar from "@/components/AuthBar";

// ランキング関連のページ。ここだけサブメニューとDiscordログインを出す
const RANKING_PAGES = [
  { href: "/ranking", label: "ランキング" },
  { href: "/me", label: "マイページ" },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const inRanking = RANKING_PAGES.some((p) => p.href === pathname);

  return (
    <header className="bar">
      <Link href="/" className="brand">
        <span className="mark" aria-hidden="true" />
        TaikoUniverse
      </Link>
      <nav>
        {inRanking
          ? RANKING_PAGES.map((p) => (
              <Link key={p.href} href={p.href} className={p.href === pathname ? "on" : ""}>{p.label}</Link>
            ))
          : null}
      </nav>
      {inRanking ? <AuthBar /> : null}
    </header>
  );
}
