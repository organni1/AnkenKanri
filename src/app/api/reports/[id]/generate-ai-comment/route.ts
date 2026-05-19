import { generateDeepSeekComment } from "@/lib/deepseek/client";
import { ensureSampleDiagnosis, store } from "@/lib/store";
import { getSupabaseDiagnosis, isSupabaseDataMode, saveSupabaseAiComment } from "@/lib/supabase/data";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const dbDiagnosis = await getSupabaseDiagnosis(id);
  const diagnosis = dbDiagnosis ?? (!isSupabaseDataMode() ? store.diagnoses.get(id) ?? (id === "sample-diagnosis" ? ensureSampleDiagnosis() : null) : null);
  if (!diagnosis) return Response.json({ error: "diagnosis not found" }, { status: 404 });
  if (!diagnosis.is_paid) return Response.json({ error: "PAYMENT_REQUIRED" }, { status: 402 });
  const comment = await generateDeepSeekComment(diagnosis);
  await saveSupabaseAiComment(diagnosis, comment);
  diagnosis.ai_comment = comment;
  if (!isSupabaseDataMode()) store.diagnoses.set(diagnosis.diagnosis_run_id, diagnosis);
  return Response.json(comment);
}
