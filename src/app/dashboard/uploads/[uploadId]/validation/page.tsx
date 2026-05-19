import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { RunDiagnosisButton } from "@/components/upload/run-diagnosis-button";
import { Card, CardContent } from "@/components/ui/card";
import { ensureSampleDiagnosis, loadStore, store } from "@/lib/store";
import { getSupabaseAccountContext, getSupabaseValidation, isSupabaseDataMode } from "@/lib/supabase/data";

type ValidationResult = {
  upload_id: string;
  summary: { total_rows: number; valid_rows: number; error_count: number; warning_count: number };
  issues: { row_number: number; issue_type: string; issue_code: string; field_name: string; message: string; raw_value?: string | null }[];
  can_run_diagnosis: boolean;
};

export default async function ValidationPage({ params }: { params: Promise<{ uploadId: string }> }) {
  const { uploadId } = await params;
  const fallbackMode = !isSupabaseDataMode();
  const account = await getSupabaseAccountContext();
  const validation = (await getSupabaseValidation(uploadId)) ?? (fallbackMode ? getFallbackValidation(uploadId) : null);
  if (!validation) notFound();

  return (
    <DashboardShell active="/dashboard/upload" companyName={account?.company_name} userName={account?.user_name} fallbackMode={fallbackMode}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">バリデーション結果</h1>
          <p className="mt-2 text-slate-600">入力エラーがある場合は診断を実行できません。警告のみであれば診断できます。</p>
        </div>
        <RunDiagnosisButton uploadId={uploadId} disabled={!validation.can_run_diagnosis} />
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <SummaryCard label="総行数" value={validation.summary.total_rows} />
        <SummaryCard label="正常行数" value={validation.summary.valid_rows} />
        <SummaryCard label="エラー数" value={validation.summary.error_count} tone="red" />
        <SummaryCard label="警告数" value={validation.summary.warning_count} tone="amber" />
      </div>

      <Card className="mt-8">
        <CardContent>
          <h2 className="font-black">検証結果一覧</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="p-3">行番号</th>
                  <th>区分</th>
                  <th>コード</th>
                  <th>対象項目</th>
                  <th>メッセージ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {validation.issues.map((issue, index) => (
                  <tr key={`${issue.issue_code}-${issue.row_number}-${index}`}>
                    <td className="p-3">{issue.row_number}</td>
                    <td>
                      <span className={issue.issue_type === "error" ? "font-black text-red-700" : "font-black text-amber-700"}>{issue.issue_type}</span>
                    </td>
                    <td>{issue.issue_code}</td>
                    <td>{issue.field_name}</td>
                    <td>{issue.message}</td>
                  </tr>
                ))}
                {!validation.issues.length && (
                  <tr>
                    <td className="p-6 text-slate-500" colSpan={5}>
                      エラー・警告はありません。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}

function SummaryCard({ label, value, tone = "slate" }: { label: string; value: number; tone?: "slate" | "red" | "amber" }) {
  const toneClassName = tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-700" : "text-slate-950";
  return (
    <Card>
      <CardContent>
        <p className="text-sm font-bold text-slate-500">{label}</p>
        <p className={`mt-2 text-3xl font-black ${toneClassName}`}>
          {value}
          <span className="text-base"> 行</span>
        </p>
      </CardContent>
    </Card>
  );
}

function getFallbackValidation(uploadId: string): ValidationResult | null {
  loadStore();
  const upload = store.uploads.get(uploadId);
  if (!upload && uploadId === "sample-upload") ensureSampleDiagnosis();
  const record = upload ?? store.uploads.get(uploadId);
  if (!record) return null;
  const errorCount = record.validation_issues.filter((issue) => issue.issue_type === "error").length;
  const warningCount = record.validation_issues.filter((issue) => issue.issue_type === "warning").length;
  return {
    upload_id: uploadId,
    summary: {
      total_rows: record.row_count,
      valid_rows: record.row_count - errorCount,
      error_count: errorCount,
      warning_count: warningCount,
    },
    issues: record.validation_issues,
    can_run_diagnosis: errorCount === 0,
  };
}
