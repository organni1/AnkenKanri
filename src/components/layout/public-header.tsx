import Link from "next/link";
import { AppLogo } from "@/components/layout/app-logo";
import { ButtonLink } from "@/components/ui/button";

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
        <AppLogo />
        <nav className="hidden items-center gap-8 text-sm font-bold text-slate-700 md:flex">
          <Link href="/#features">機能</Link>
          <Link href="/#pricing">料金</Link>
          <Link href="/#faq">FAQ</Link>
          <Link href="/login">ログイン</Link>
        </nav>
        <ButtonLink href="/dashboard/upload" className="hidden md:inline-flex">
          無料で診断する
        </ButtonLink>
      </div>
    </header>
  );
}
