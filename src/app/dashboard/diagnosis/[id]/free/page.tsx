import { notFound } from "next/navigation";
import { FreeResult } from "@/components/diagnosis/free-result";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ensureSampleDiagnosis, store } from "@/lib/store";
import { getSupabaseAccountContext, getSupabaseDiagnosis, isSupabaseDataMode } from "@/lib/supabase/data";

export default async function FreeDiagnosisPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fallbackMode = !isSupabaseDataMode();
  const account = await getSupabaseAccountContext();
  const dbDiagnosis = await getSupabaseDiagnosis(id);
  const diagnosis = dbDiagnosis ?? (fallbackMode ? store.diagnoses.get(id) ?? (id === "sample-diagnosis" ? ensureSampleDiagnosis() : null) : null);
  if (!diagnosis) notFound();

  return (
    <DashboardShell
      active={fallbackMode ? "/dashboard/diagnosis/sample-diagnosis/free" : "/dashboard/upload"}
      companyName={account?.company_name}
      userName={account?.user_name}
      fallbackMode={fallbackMode}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">無料診断結果</h1>
          <p className="mt-2 text-slate-600">あなたのデータを固定ロジックで分析しました。まずは全体傾向を確認しましょう。</p>
        </div>
        <a href="/dashboard/upload" className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-bold">
          診断をやり直す
        </a>
      </div>
      <div className="mt-8">
        <FreeResult diagnosis={diagnosis} />
      </div>
    </DashboardShell>
  );
}
