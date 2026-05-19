import Link from "next/link";
import { appIcons } from "@/lib/icons";

export function AppLogo() {
  const Logo = appIcons.logo;

  return (
    <Link href="/" className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-teal-600 bg-white text-teal-700">
        <Logo className="h-6 w-6" />
      </div>
      <div className="leading-tight">
        <p className="text-lg font-black tracking-normal text-slate-950">案件収支AIチェッカー</p>
        <p className="text-xs font-medium text-slate-500">Project Profit AI</p>
      </div>
    </Link>
  );
}
