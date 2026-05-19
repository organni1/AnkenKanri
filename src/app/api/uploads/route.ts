import { parseUploadFile } from "@/lib/excel/parser";
import { createUpload } from "@/lib/store";
import { createSupabaseUpload, isSupabaseDataMode } from "@/lib/supabase/data";
import { validateRows } from "@/lib/validation/rules";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "file is required" }, { status: 400 });
    }
    if (file.size > 10 * 1024 * 1024) {
      return Response.json({ error: "最大10MBまで対応しています" }, { status: 400 });
    }
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith(".xlsx") && !lowerName.endsWith(".csv")) {
      return Response.json({ error: ".xlsx / .csv のみ対応しています" }, { status: 400 });
    }

    const rows = await parseUploadFile(file);
    if (rows.length > 1000) {
      return Response.json({ error: "最大1,000行まで対応しています" }, { status: 400 });
    }
    const issues = validateRows(rows);
    const period = String(formData.get("period") ?? "2026-05");
    const currency = String(formData.get("currency") ?? "JPY");
    const grossMarginThreshold = Number(formData.get("gross_margin_threshold") ?? 0.2);
    const deleteOriginalAfterProcessing = String(formData.get("delete_original_after_processing") ?? "true") === "true";
    const dbUpload = await createSupabaseUpload({
      file,
      rows,
      validation_issues: issues,
      period,
      currency,
      gross_margin_threshold: grossMarginThreshold,
      delete_original_after_processing: deleteOriginalAfterProcessing,
    });
    if (dbUpload) return Response.json(dbUpload);
    if (isSupabaseDataMode()) {
      return Response.json({ error: "認証または会社情報を確認できません" }, { status: 401 });
    }

    const upload = createUpload({
      company_id: "demo-company",
      user_id: "demo-user",
      file_name: file.name,
      file_type: lowerName.endsWith(".csv") ? "csv" : "xlsx",
      row_count: rows.length,
      period,
      currency,
      gross_margin_threshold: grossMarginThreshold,
      delete_original_after_processing: deleteOriginalAfterProcessing,
      rows,
      validation_issues: issues,
    });

    return Response.json({
      upload_id: upload.upload_id,
      status: "uploaded",
      file_name: upload.file_name,
      row_count: upload.row_count,
    });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "upload failed" }, { status: 400 });
  }
}
