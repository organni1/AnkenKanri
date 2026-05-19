import { buildReportWorkbook } from "@/lib/export/excel";
import { ensureSampleDiagnosis, loadStore, store } from "@/lib/store";
import { getSupabaseDiagnosis, isSupabaseDataMode } from "@/lib/supabase/data";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  loadStore();
  const { id } = await context.params;
  const dbDiagnosis = await getSupabaseDiagnosis(id);
  const diagnosis = dbDiagnosis ?? (!isSupabaseDataMode() ? store.diagnoses.get(id) ?? (id === "sample-diagnosis" ? ensureSampleDiagnosis() : null) : null);
  if (!diagnosis) return Response.json({ error: "diagnosis not found" }, { status: 404 });
  if (!diagnosis.is_paid) return Response.json({ error: "PAYMENT_REQUIRED" }, { status: 402 });
  const buffer = await buildReportWorkbook(diagnosis);
  const yyyymm = diagnosis.period.replace("-", "");
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="project_profit_report_${yyyymm}_${diagnosis.diagnosis_run_id}.xlsx"`,
    },
  });
}
