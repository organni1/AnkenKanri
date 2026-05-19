import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ensureSampleDiagnosis, store } from "@/lib/store";
import { getSupabaseAccountContext, getSupabaseRecentDiagnoses, isSupabaseDataMode } from "@/lib/supabase/data";
import { formatCurrency, formatPercent } from "@/lib/utils";

export default async function HistoryPage() {
  const fallbackMode = !isSupabaseDataMode();
  const account = await getSupabaseAccountContext();
  const dbItems = await getSupabaseRecentDiagnoses();
  const items = dbItems ?? (fallbackMode ? getFallbackHistory() : []);

  return (
    <DashboardShell active="/dashboard/history" companyName={account?.company_name} userName={account?.user_name} fallbackMode={fallbackMode}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">診断履歴</h1>
          <p className="mt-2 text-slate-600">過去に実行した診断の概要と、無料結果/詳細レポートへの導線を確認できます。</p>
        </div>
        <ButtonLink href="/dashboard/upload">新規診断</ButtonLink>
      </div>

      <Card className="mt-8">
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="p-3">対象月</th>
                  <th>作成日時</th>
                  <th>売上</th>
                  <th>粗利</th>
                  <th>粗利率</th>
                  <th>アラート</th>
                  <th>状態</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.diagnosis_run_id}>
                    <td className="p-3 font-bold">{item.period}</td>
                    <td>{new Date(item.created_at).toLocaleString("ja-JP")}</td>
                    <td>{formatCurrency(item.total_revenue)}</td>
                    <td>{formatCurrency(item.gross_profit)}</td>
                    <td>{formatPercent(item.gross_profit_rate)}</td>
                    <td>{item.alert_count}件</td>
                    <td>{item.is_paid ? "詳細閲覧可" : "無料結果のみ"}</td>
                    <td>
                      <a className="font-bold text-teal-700" href={item.is_paid ? `/dashboard/reports/${item.diagnosis_run_id}` : `/dashboard/diagnosis/${item.diagnosis_run_id}/free`}>
                        開く
                      </a>
                    </td>
                  </tr>
                ))}
                {!items.length && (
                  <tr>
                    <td className="p-6 text-slate-500" colSpan={8}>
                      診断履歴はまだありません。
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

function getFallbackHistory() {
  ensureSampleDiagnosis();
  return Array.from(store.diagnoses.values()).map((diagnosis) => ({
    diagnosis_run_id: diagnosis.diagnosis_run_id,
    period: diagnosis.period,
    created_at: diagnosis.created_at,
    total_revenue: diagnosis.summary.total_revenue,
    gross_profit: diagnosis.summary.gross_profit,
    gross_profit_rate: diagnosis.summary.gross_profit_rate,
    alert_count: diagnosis.summary.alert_count,
    is_paid: diagnosis.is_paid,
  }));
}
