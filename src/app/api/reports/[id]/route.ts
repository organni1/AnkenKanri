import { ensureSampleDiagnosis, loadStore, store } from "@/lib/store";
import { getSupabaseDiagnosis, isSupabaseDataMode } from "@/lib/supabase/data";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  loadStore();
  const { id } = await context.params;
  const dbDiagnosis = await getSupabaseDiagnosis(id);
  if (dbDiagnosis) return toPaidReportResponse(dbDiagnosis);
  if (isSupabaseDataMode()) return Response.json({ error: "diagnosis not found" }, { status: 404 });

  const diagnosis = store.diagnoses.get(id) ?? (id === "sample-diagnosis" ? ensureSampleDiagnosis() : null);
  if (!diagnosis) return Response.json({ error: "diagnosis not found" }, { status: 404 });
  return toPaidReportResponse(diagnosis);
}

function toPaidReportResponse(diagnosis: NonNullable<Awaited<ReturnType<typeof getSupabaseDiagnosis>>>) {
  if (!diagnosis.is_paid) return Response.json({ error: "PAYMENT_REQUIRED" }, { status: 402 });
  return Response.json({
    diagnosis_run_id: diagnosis.diagnosis_run_id,
    is_paid: diagnosis.is_paid,
    summary: diagnosis.summary,
    project_summaries: diagnosis.project_summaries,
    alerts: diagnosis.alerts,
    unbilled_items: diagnosis.unbilled_items,
    unpaid_items: diagnosis.unpaid_items,
    validation_issues: diagnosis.validation_issues,
    similar_project_names: diagnosis.similar_project_names,
    ai_comment: diagnosis.ai_comment,
  });
}
