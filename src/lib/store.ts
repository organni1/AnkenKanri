import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { AiComment, DiagnosisResult, UploadRecord } from "@/lib/types";
import { runDiagnosis } from "@/lib/diagnosis/engine";
import { sampleRows } from "@/lib/sample-data";
import { generateId } from "@/lib/utils";
import { validateRows } from "@/lib/validation/rules";

const globalStore = globalThis as typeof globalThis & {
  projectProfitStore?: {
    uploads: Map<string, UploadRecord>;
    diagnoses: Map<string, DiagnosisResult>;
  };
};

export const store =
  globalStore.projectProfitStore ??
  (globalStore.projectProfitStore = {
    uploads: new Map<string, UploadRecord>(),
    diagnoses: new Map<string, DiagnosisResult>(),
  });

const storePath = path.join(process.cwd(), ".mvp-store.json");

loadStore();

export function ensureSampleDiagnosis() {
  const existing = store.diagnoses.get("sample-diagnosis");
  if (existing) return existing;

  const validationIssues = validateRows(sampleRows);
  const result = runDiagnosis({
    upload_id: "sample-upload",
    company_id: "demo-company",
    user_id: "demo-user",
    period: "2026-05",
    currency: "JPY",
    gross_margin_threshold: 0.2,
    rows: sampleRows,
    validation_issues: validationIssues,
  });

  result.diagnosis_run_id = "sample-diagnosis";
  result.is_paid = true;
  result.ai_comment = {
    overall_summary:
      "今月は総売上に対して粗利は確保できていますが、赤字案件と未請求が混在しており、早めの確認が必要です。",
    key_risks: [
      {
        title: "赤字案件があります",
        description: "業務システム開発は原価が売上を上回っています。",
        severity: "high",
      },
      {
        title: "未請求が残っています",
        description: "請求予定日が近い案件を優先して確認してください。",
        severity: "high",
      },
    ],
    projects_to_review: [
      {
        project_name: "業務システム開発",
        reason: "粗利がマイナスです。",
        recommended_action: "追加請求と外注費の内訳を確認してください。",
      },
    ],
    recommended_actions: [
      "赤字案件の原価内訳を確認する",
      "未請求案件を今週中に請求する",
      "低粗利案件の見積基準を見直す",
    ],
    status: "generated",
  };

  store.diagnoses.set(result.diagnosis_run_id, result);
  saveStore();
  return result;
}

export function createUpload(input: Omit<UploadRecord, "upload_id" | "created_at" | "status">) {
  const upload: UploadRecord = {
    ...input,
    upload_id: generateId("upload"),
    created_at: new Date().toISOString(),
    status: "parsed",
  };
  store.uploads.set(upload.upload_id, upload);
  saveStore();
  return upload;
}

export function markDiagnosisPaid(id: string, aiComment?: AiComment | null) {
  loadStore();
  const diagnosis = store.diagnoses.get(id) ?? (id === "sample-diagnosis" ? ensureSampleDiagnosis() : null);
  if (!diagnosis) return null;

  diagnosis.is_paid = true;
  if (aiComment !== undefined) diagnosis.ai_comment = aiComment;
  store.diagnoses.set(diagnosis.diagnosis_run_id, diagnosis);
  saveStore();
  return diagnosis;
}

export function saveStore() {
  writeFileSync(
    storePath,
    JSON.stringify(
      {
        uploads: Array.from(store.uploads.entries()),
        diagnoses: Array.from(store.diagnoses.entries()),
      },
      null,
      2,
    ),
    "utf8",
  );
}

export function loadStore() {
  if (!existsSync(storePath)) return;
  try {
    const parsed = JSON.parse(readFileSync(storePath, "utf8")) as {
      uploads?: [string, UploadRecord][];
      diagnoses?: [string, DiagnosisResult][];
    };
    store.uploads = new Map(parsed.uploads ?? []);
    store.diagnoses = new Map(parsed.diagnoses ?? []);
  } catch {
    store.uploads = new Map();
    store.diagnoses = new Map();
  }
}
