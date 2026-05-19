import Link from "next/link";
import type { ReactNode } from "react";
import { AppLogo } from "@/components/layout/app-logo";
import { appIcons } from "@/lib/icons";
import { cn } from "@/lib/utils";

type DashboardShellProps = {
  children: ReactNode;
  active?: string;
  companyName?: string;
  userName?: string;
  fallbackMode?: boolean;
};

export function DashboardShell({
  children,
  active,
  companyName = "株式会社サンプル",
  userName = "山田 太郎",
  fallbackMode = true,
}: DashboardShellProps) {
  const Help = appIcons.help;
  const Bell = appIcons.notification;
  const User = appIcons.user;
  const navItems = [
    { label: "ダッシュボード", href: "/dashboard", icon: appIcons.dashboard },
    { label: "ファイルアップロード", href: "/dashboard/upload", icon: appIcons.upload },
    { label: "テンプレート", href: "/dashboard/template", icon: appIcons.excelExport },
    {
      label: "無料診断",
      href: fallbackMode ? "/dashboard/diagnosis/sample-diagnosis/free" : "/dashboard/upload",
      icon: appIcons.diagnosis,
    },
    {
      label: "レポート",
      href: fallbackMode ? "/dashboard/reports/sample-diagnosis" : "/dashboard/history",
      icon: appIcons.report,
    },
    { label: "診断履歴", href: "/dashboard/history", icon: appIcons.history },
    { label: "設定", href: "/dashboard/settings", icon: appIcons.settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="flex h-16 items-center justify-between px-6">
          <AppLogo />
          <div className="flex items-center gap-5 text-sm font-bold text-slate-700">
            <span className="hidden items-center gap-2 md:flex">
              <Help className="h-5 w-5" />
              ヘルプ
            </span>
            <span className="hidden items-center gap-2 md:flex">
              <Bell className="h-5 w-5" />
              通知
            </span>
            <span className="hidden max-w-48 truncate text-right text-xs text-slate-500 lg:block">{companyName}</span>
            <span className="flex items-center gap-2">
              <User className="h-8 w-8 rounded-full bg-teal-50 p-1.5 text-teal-700" />
              {userName}
            </span>
          </div>
        </div>
      </header>
      <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-[260px_1fr]">
        <aside className="hidden border-r border-slate-200 bg-white p-5 lg:block">
          <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
            <p className="text-xs font-bold text-slate-500">会社</p>
            <p className="mt-1 truncate text-sm font-black text-slate-900">{companyName}</p>
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = active === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-bold text-slate-600 hover:bg-teal-50 hover:text-teal-700",
                    isActive && "bg-teal-50 text-teal-700",
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-12 rounded-lg border border-teal-200 bg-teal-50 p-4">
            <p className="text-xs text-slate-600">現在のプラン</p>
            <p className="mt-1 text-xl font-black text-teal-700">Free</p>
            <Link
              href={fallbackMode ? "/dashboard/diagnosis/sample-diagnosis/free" : "/dashboard/settings"}
              className="mt-4 inline-flex w-full justify-center rounded-lg border border-teal-300 bg-white px-3 py-2 text-sm font-bold text-teal-700"
            >
              プランを確認
            </Link>
          </div>
        </aside>
        <main className="p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}
