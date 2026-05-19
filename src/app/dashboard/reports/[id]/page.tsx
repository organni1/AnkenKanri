import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { PaidReport } from "@/components/reports/paid-report";
import { Card, CardContent } from "@/components/ui/card";
import { ensureSampleDiagnosis, store } from "@/lib/store";
import { getSupabaseAccountContext, getSupabaseDiagnosis, isSupabaseDataMode } from "@/lib/supabase/data";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fallbackMode = !isSupabaseDataMode();
  const account = await getSupabaseAccountContext();
  const dbDiagnosis = await getSupabaseDiagnosis(id);
  const diagnosis = dbDiagnosis ?? (fallbackMode ? store.diagnoses.get(id) ?? (id === "sample-diagnosis" ? ensureSampleDiagnosis() : null) : null);
  if (!diagnosis) notFound();

  const companyName = account?.company_name ?? "株式会社サンプル";
  const userName = account?.user_name ?? "山田 太郎";

  if (!diagnosis.is_paid) {
    return (
      <DashboardShell active={fallbackMode ? "/dashboard/reports/sample-diagnosis" : "/dashboard/history"} companyName={companyName} userName={userName} fallbackMode={fallbackMode}>
        <h1 className="text-3xl font-black">詳細診断レポート</h1>
        <Card className="mt-8 border-teal-300 bg-teal-50/70">
          <CardContent>
            <h2 className="text-2xl font-black">詳細はロックされています</h2>
            <p className="mt-2 text-slate-600">決済完了後のみ、具体的な案件名・明細・Excel出力を表示します。</p>
            <a className="mt-6 inline-flex rounded-lg bg-teal-600 px-5 py-3 text-sm font-black text-white" href={`/dashboard/diagnosis/${diagnosis.diagnosis_run_id}/free`}>
              無料診断結果へ戻る
            </a>
          </CardContent>
        </Card>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell active={fallbackMode ? "/dashboard/reports/sample-diagnosis" : "/dashboard/history"} companyName={companyName} userName={userName} fallbackMode={fallbackMode}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">詳細診断レポート</h1>
          <p className="mt-2 text-slate-600">
            対象月：{diagnosis.period}　会社情報：{companyName}　最終更新：{new Date(diagnosis.completed_at).toLocaleString("ja-JP")}
          </p>
        </div>
        <a href="/api/dashboard/recent-diagnosis" className="rounded-lg border border-teal-200 bg-white px-4 py-3 text-sm font-bold text-teal-700">
          データを更新
        </a>
      </div>
      <div className="mt-8">
        <PaidReport diagnosis={diagnosis} />
      </div>
    </DashboardShell>
  );
}
