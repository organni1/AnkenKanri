import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { appIcons } from "@/lib/icons";
import { getSystemHealth } from "@/lib/system/health";
import { getSupabaseAccountContext, isSupabaseDataMode } from "@/lib/supabase/data";

const statusLabels = {
  configured: "設定済み",
  missing: "未設定",
  unreachable: "接続不可",
};

const statusClassNames = {
  configured: "bg-emerald-50 text-emerald-700 border-emerald-200",
  missing: "bg-amber-50 text-amber-700 border-amber-200",
  unreachable: "bg-red-50 text-red-700 border-red-200",
};

export default async function SettingsPage() {
  const account = await getSupabaseAccountContext();
  const health = await getSystemHealth();
  const companyName = account?.company_name ?? "株式会社サンプル";
  const userName = account?.user_name ?? "山田 太郎";
  const Shield = appIcons.security;

  return (
    <DashboardShell active="/dashboard/settings" companyName={companyName} userName={userName} fallbackMode={!isSupabaseDataMode()}>
      <h1 className="text-3xl font-black">アカウント設定</h1>
      <div className="mt-8 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardContent>
            <h2 className="text-lg font-black">会社・ユーザー情報</h2>
            <div className="mt-5 grid gap-4">
              <ReadOnlyField label="会社名" value={companyName} />
              <ReadOnlyField label="ユーザー名" value={userName} />
              <ReadOnlyField label="メールアドレス" value={account?.user_email ?? "demo@example.com"} />
              <ReadOnlyField label="業種" value={account?.industry ?? "creative_services"} />
              <ReadOnlyField label="低粗利基準" value={`${Math.round((account?.gross_margin_threshold ?? 0.2) * 100)}%`} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <div className="flex items-center gap-3">
              <Shield className="h-6 w-6 text-teal-700" />
              <div>
                <h2 className="text-lg font-black">本番接続ステータス</h2>
                <p className="text-sm text-slate-500">現在の実行モード: {health.mode === "supabase" ? "Supabase接続" : "ローカルfallback"}</p>
              </div>
            </div>
            <div className="mt-5 grid gap-3">
              {Object.entries(health.services).map(([key, value]) => (
                <div className="rounded-lg border border-slate-200 p-4" key={key}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-black">{serviceName(key)}</p>
                    <span className={`rounded-full border px-3 py-1 text-xs font-black ${statusClassNames[value.status]}`}>{statusLabels[value.status]}</span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{value.detail}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <label className="text-sm font-bold">
      {label}
      <input className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" defaultValue={value} readOnly />
    </label>
  );
}

function serviceName(key: string) {
  const names: Record<string, string> = {
    supabase_auth: "Supabase Auth",
    supabase_db: "Supabase Database",
    supabase_storage: "Supabase Storage",
    stripe: "Stripe",
    stripe_webhook: "Stripe Webhook",
    deepseek: "DeepSeek",
  };
  return names[key] ?? key;
}
