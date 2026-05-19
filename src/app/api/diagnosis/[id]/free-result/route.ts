import { ensureSampleDiagnosis, store } from "@/lib/store";
import { getSupabaseDiagnosis, isSupabaseDataMode } from "@/lib/supabase/data";
import type { DiagnosisResult } from "@/lib/types";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const dbDiagnosis = await getSupabaseDiagnosis(id);
  if (dbDiagnosis) return Response.json(toFreeResult(dbDiagnosis));
  if (isSupabaseDataMode()) return Response.json({ error: "diagnosis not found" }, { status: 404 });

  const diagnosis = store.diagnoses.get(id) ?? (id === "sample-diagnosis" ? ensureSampleDiagnosis() : null);
  if (!diagnosis) return Response.json({ error: "diagnosis not found" }, { status: 404 });
  return Response.json(toFreeResult(diagnosis));
}

function toFreeResult(diagnosis: DiagnosisResult) {
  return {
    diagnosis_run_id: diagnosis.diagnosis_run_id,
    is_paid: diagnosis.is_paid,
    summary: {
      total_revenue: diagnosis.summary.total_revenue,
      total_cost: diagnosis.summary.total_cost,
      gross_profit: diagnosis.summary.gross_profit,
      gross_profit_rate: diagnosis.summary.gross_profit_rate,
      project_count: diagnosis.summary.project_count,
    },
    issue_counts: diagnosis.issue_counts,
    preview_projects: diagnosis.project_summaries.slice(0, 5).map((project) => ({
      project_name: "一部非表示",
      revenue_total: project.revenue_total,
      gross_profit: project.gross_profit,
      gross_profit_rate: project.gross_profit_rate,
    })),
    cta: {
      message: "詳細レポートでは、具体的な案件名・明細・改善アクションを確認できます。",
      price: 1980,
    },
  };
}
