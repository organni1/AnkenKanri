import { ensureSampleDiagnosis, loadStore, store } from "@/lib/store";
import { getSupabaseValidation, isSupabaseDataMode } from "@/lib/supabase/data";

export async function GET(_request: Request, context: { params: Promise<{ uploadId: string }> }) {
  loadStore();
  const { uploadId } = await context.params;
  const dbValidation = await getSupabaseValidation(uploadId);
  if (dbValidation) return Response.json(dbValidation);
  if (isSupabaseDataMode()) {
    return Response.json({ error: "upload not found" }, { status: 404 });
  }
  const upload = store.uploads.get(uploadId);
  if (!upload && uploadId === "sample-upload") ensureSampleDiagnosis();
  const record = upload ?? store.uploads.get(uploadId);
  if (!record) return Response.json({ error: "upload not found" }, { status: 404 });
  const errorCount = record.validation_issues.filter((issue) => issue.issue_type === "error").length;
  const warningCount = record.validation_issues.filter((issue) => issue.issue_type === "warning").length;
  return Response.json({
    upload_id: uploadId,
    summary: {
      total_rows: record.row_count,
      valid_rows: record.row_count - errorCount,
      error_count: errorCount,
      warning_count: warningCount,
    },
    issues: record.validation_issues,
    can_run_diagnosis: errorCount === 0,
  });
}
