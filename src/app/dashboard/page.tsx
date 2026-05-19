import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ensureSampleDiagnosis, store } from "@/lib/store";
import { getSupabaseAccountContext, getSupabaseRecentDiagnoses, isSupabaseDataMode } from "@/lib/supabase/data";
import { formatCurrency, formatPercent } from "@/lib/utils";

export default async function DashboardPage() {
  const account = await getSupabaseAccountContext();
  const dbItems = await getSupabaseRecentDiagnoses();
  const fallbackMode = !isSupabaseDataMode();
  const items =
    dbItems?.map((item) => ({
      diagnosis_run_id: item.diagnosis_run_id,
      period: item.period,
      created_at: item.created_at,
      summary: {
        total_revenue: item.total_revenue,
        gross_profit: item.gross_profit,
        gross_profit_rate: item.gross_profit_rate,
        alert_count: item.alert_count,
      },
      is_paid: item.is_paid,
    })) ?? (fallbackMode ? getFallbackDiagnoses() : []);
  const companyName = account?.company_name ?? "株式会社サンプル";
  const userName = account?.user_name ?? "山田 太郎";

  return (
    <DashboardShell active="/dashboard" companyName={companyName} userName={userName} fallbackMode={fallbackMode}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">ダッシュボード</h1>
          <p className="mt-2 text-slate-600">{companyName} の診断履歴と新規診断の導線を確認できます。</p>
        </div>
        <ButtonLink href="/dashboard/upload">新しいファイルをアップロード</ButtonLink>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-4">
        {items.slice(0, 1).map((diagnosis) =>
          [
            ["総売上", formatCurrency(diagnosis.summary.total_revenue)],
            ["総粗利", formatCurrency(diagnosis.summary.gross_profit)],
            ["粗利率", formatPercent(diagnosis.summary.gross_profit_rate)],
            ["アラート", `${diagnosis.summary.alert_count}件`],
          ].map(([label, value]) => (
            <Card key={label}>
              <CardContent>
                <p className="text-sm font-bold text-slate-500">{label}</p>
                <p className="mt-2 text-2xl font-black">{value}</p>
              </CardContent>
            </Card>
          )),
        )}
      </div>

      <Card className="mt-8">
        <CardContent>
          <h2 className="font-black">最近の診断</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="p-3">対象月</th>
                  <th>売上</th>
                  <th>粗利</th>
                  <th>粗利率</th>
                  <th>状態</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr className="border-t border-slate-100" key={item.diagnosis_run_id}>
                    <td className="p-3 font-bold">{item.period}</td>
                    <td>{formatCurrency(item.summary.total_revenue)}</td>
                    <td>{formatCurrency(item.summary.gross_profit)}</td>
                    <td>{formatPercent(item.summary.gross_profit_rate)}</td>
                    <td>{item.is_paid ? "詳細閲覧可" : "無料結果"}</td>
                    <td>
                      <a className="font-bold text-teal-700" href={item.is_paid ? `/dashboard/reports/${item.diagnosis_run_id}` : `/dashboard/diagnosis/${item.diagnosis_run_id}/free`}>
                        開く
                      </a>
                    </td>
                  </tr>
                ))}
                {!items.length && (
                  <tr className="border-t border-slate-100">
                    <td className="p-6 text-slate-500" colSpan={6}>
                      まだ診断履歴がありません。テンプレートをアップロードして最初の診断を実行してください。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}

function getFallbackDiagnoses() {
  ensureSampleDiagnosis();
  return Array.from(store.diagnoses.values());
}
