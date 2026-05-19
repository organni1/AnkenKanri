import { runDiagnosis } from "@/lib/diagnosis/engine";
import { loadStore, saveStore, store } from "@/lib/store";
import { isSupabaseDataMode, runSupabaseDiagnosis } from "@/lib/supabase/data";

export async function POST(request: Request) {
  loadStore();
  const body = await request.json();
  const dbDiagnosis = await runSupabaseDiagnosis(String(body.upload_id));
  if (dbDiagnosis) {
    return Response.json({
      diagnosis_run_id: dbDiagnosis.diagnosis_run_id,
      status: "completed",
      summary: {
        total_revenue: dbDiagnosis.summary.total_revenue,
        total_cost: dbDiagnosis.summary.total_cost,
        gross_profit: dbDiagnosis.summary.gross_profit,
        gross_profit_rate: dbDiagnosis.summary.gross_profit_rate,
        project_count: dbDiagnosis.summary.project_count,
        alert_count: dbDiagnosis.summary.alert_count,
      },
    });
  }
  if (isSupabaseDataMode()) {
    return Response.json({ error: "upload not found" }, { status: 404 });
  }
  const upload = store.uploads.get(String(body.upload_id));
  if (!upload) return Response.json({ error: "upload not found" }, { status: 404 });
  if (upload.validation_issues.some((issue) => issue.issue_type === "error")) {
    return Response.json({ error: "Errorがあるため診断を実行できません" }, { status: 400 });
  }

  const diagnosis = runDiagnosis({
    upload_id: upload.upload_id,
    company_id: upload.company_id,
    user_id: upload.user_id,
    period: upload.period,
    currency: upload.currency,
    gross_margin_threshold: upload.gross_margin_threshold,
    rows: upload.rows,
    validation_issues: upload.validation_issues,
  });
  store.diagnoses.set(diagnosis.diagnosis_run_id, diagnosis);
  saveStore();

  return Response.json({
    diagnosis_run_id: diagnosis.diagnosis_run_id,
    status: "completed",
    summary: {
      total_revenue: diagnosis.summary.total_revenue,
      total_cost: diagnosis.summary.total_cost,
      gross_profit: diagnosis.summary.gross_profit,
      gross_profit_rate: diagnosis.summary.gross_profit_rate,
      project_count: diagnosis.summary.project_count,
      alert_count: diagnosis.summary.alert_count,
    },
  });
}
