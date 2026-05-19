import { ensureSampleDiagnosis, store } from "@/lib/store";
import { getSupabaseRecentDiagnoses, isSupabaseDataMode } from "@/lib/supabase/data";

export async function GET() {
  const dbItems = await getSupabaseRecentDiagnoses();
  if (dbItems) return Response.json({ items: dbItems });
  if (isSupabaseDataMode()) return Response.json({ error: "認証または会社情報を確認できません" }, { status: 401 });
  ensureSampleDiagnosis();
  return Response.json({
    items: Array.from(store.diagnoses.values()).map((diagnosis) => ({
      diagnosis_run_id: diagnosis.diagnosis_run_id,
      period: diagnosis.period,
      created_at: diagnosis.created_at,
      total_revenue: diagnosis.summary.total_revenue,
      gross_profit: diagnosis.summary.gross_profit,
      gross_profit_rate: diagnosis.summary.gross_profit_rate,
      alert_count: diagnosis.summary.alert_count,
      is_paid: diagnosis.is_paid,
    })),
  });
}
