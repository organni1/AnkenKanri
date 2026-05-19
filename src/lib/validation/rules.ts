import type { TransactionStatus, TransactionType, UploadedRow, ValidationIssue } from "@/lib/types";
import { normalizeProjectName, parseDateValue } from "@/lib/utils";

export const transactionTypeMap: Record<string, TransactionType> = {
  売上: "revenue",
  revenue: "revenue",
  外注費: "outsourcing_cost",
  outsourcing_cost: "outsourcing_cost",
  経費: "expense",
  expense: "expense",
};

export const statusMap: Record<string, TransactionStatus> = {
  未請求: "unbilled",
  unbilled: "unbilled",
  請求済: "billed",
  billed: "billed",
  入金済: "paid_by_client",
  paid_by_client: "paid_by_client",
  未払い: "unpaid",
  unpaid: "unpaid",
  支払済: "paid_to_vendor",
  paid_to_vendor: "paid_to_vendor",
};

const allowedStatuses: Record<TransactionType, TransactionStatus[]> = {
  revenue: ["unbilled", "billed", "paid_by_client"],
  outsourcing_cost: ["unpaid", "paid_to_vendor"],
  expense: ["unpaid", "paid_to_vendor"],
};

export const templateColumns = [
  "project_name",
  "client_name",
  "transaction_type",
  "transaction_date",
  "amount",
  "status",
  "vendor_or_partner",
  "person_in_charge",
  "invoice_no",
  "due_date",
  "memo",
  "transaction_id",
];

export function normalizeRawRow(raw: Record<string, unknown>, rowNumber: number): UploadedRow {
  const projectName = String(raw.project_name ?? "").trim();
  const typeRaw = String(raw.transaction_type ?? "").trim();
  const statusRaw = String(raw.status ?? "").trim();
  const amountRaw = raw.amount;
  const amount =
    amountRaw === null || amountRaw === undefined || amountRaw === ""
      ? null
      : Number(String(amountRaw).replace(/,/g, ""));

  return {
    row_number: rowNumber,
    project_name: projectName,
    normalized_project_name: normalizeProjectName(projectName),
    client_name: String(raw.client_name ?? "").trim(),
    transaction_type: transactionTypeMap[typeRaw] ?? "",
    transaction_date: parseDateValue(raw.transaction_date),
    amount: Number.isFinite(amount) ? amount : null,
    status: statusMap[statusRaw] ?? "",
    vendor_or_partner: String(raw.vendor_or_partner ?? "").trim(),
    person_in_charge: String(raw.person_in_charge ?? "").trim(),
    invoice_no: String(raw.invoice_no ?? "").trim(),
    due_date: parseDateValue(raw.due_date),
    memo: String(raw.memo ?? "").trim(),
    transaction_id: String(raw.transaction_id ?? "").trim(),
    raw_json: raw,
  };
}

export function validateRows(rows: UploadedRow[], today = new Date()): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const duplicateKeys = new Map<string, UploadedRow[]>();
  const todayText = today.toISOString().slice(0, 10);

  for (const row of rows) {
    const raw = row.raw_json;
    const rawType = String(raw.transaction_type ?? "").trim();
    const rawStatus = String(raw.status ?? "").trim();
    const rawAmount = raw.amount;

    if (!row.project_name) pushIssue(issues, row, "error", "VAL-E01", "project_name", "案件名が空欄です", raw.project_name);
    if (!rawType) pushIssue(issues, row, "error", "VAL-E02", "transaction_type", "種別が空欄です", raw.transaction_type);
    if (rawType && !row.transaction_type) pushIssue(issues, row, "error", "VAL-E03", "transaction_type", "種別は「売上」「外注費」「経費」から選択してください", raw.transaction_type);
    if (!raw.transaction_date) pushIssue(issues, row, "error", "VAL-E04", "transaction_date", "日付が空欄です", raw.transaction_date);
    if (raw.transaction_date && !row.transaction_date) pushIssue(issues, row, "error", "VAL-E05", "transaction_date", "日付形式を確認してください", raw.transaction_date);
    if (rawAmount === null || rawAmount === undefined || rawAmount === "") pushIssue(issues, row, "error", "VAL-E06", "amount", "金額が空欄です", rawAmount);
    if (!(rawAmount === null || rawAmount === undefined || rawAmount === "") && row.amount === null) pushIssue(issues, row, "error", "VAL-E07", "amount", "金額は数値で入力してください", rawAmount);
    if (!rawStatus) pushIssue(issues, row, "error", "VAL-E08", "status", "ステータスが空欄です", raw.status);
    if (row.transaction_type && row.status && !allowedStatuses[row.transaction_type].includes(row.status)) {
      pushIssue(issues, row, "error", "VAL-E09", "status", "種別に対して利用できないステータスです", raw.status);
    }

    if (row.amount === 0) pushIssue(issues, row, "warning", "VAL-W01", "amount", "金額が0円です", rawAmount);
    if (typeof row.amount === "number" && row.amount < 0) pushIssue(issues, row, "warning", "VAL-W02", "amount", "金額がマイナスです。原則として正の数で入力してください", rawAmount);
    if (!row.client_name) pushIssue(issues, row, "warning", "VAL-W03", "client_name", "顧客名が空欄です", raw.client_name);
    if (row.due_date && row.due_date < todayText && (row.status === "unbilled" || row.status === "unpaid")) {
      pushIssue(issues, row, "warning", "VAL-W04", "due_date", "期限日を過ぎています", raw.due_date);
    }
    if (row.transaction_type === "revenue" && (row.status === "billed" || row.status === "paid_by_client") && !row.invoice_no) {
      pushIssue(issues, row, "warning", "VAL-W05", "invoice_no", "請求書番号が未入力です", raw.invoice_no);
    }

    const duplicateKey = [
      row.project_name,
      row.transaction_type,
      row.transaction_date,
      row.amount,
      row.vendor_or_partner || "__empty_vendor__",
    ].join("|");
    if (row.project_name && row.transaction_type && row.transaction_date && row.amount !== null) {
      duplicateKeys.set(duplicateKey, [...(duplicateKeys.get(duplicateKey) ?? []), row]);
    }
  }

  for (const candidates of duplicateKeys.values()) {
    if (candidates.length > 1) {
      for (const row of candidates) {
        pushIssue(issues, row, "warning", "VAL-W06", "transaction_id", "重複の可能性があります", row.transaction_id);
      }
    }
  }

  const projectNames = Array.from(new Set(rows.map((row) => row.project_name).filter(Boolean)));
  for (let i = 0; i < projectNames.length; i += 1) {
    for (let j = i + 1; j < projectNames.length; j += 1) {
      if (similarity(normalizeProjectName(projectNames[i]), normalizeProjectName(projectNames[j])) >= 0.85) {
        for (const row of rows.filter((item) => item.project_name === projectNames[i] || item.project_name === projectNames[j])) {
          pushIssue(issues, row, "warning", "VAL-W07", "project_name", "同一案件の可能性があります", row.project_name);
        }
      }
    }
  }

  return issues;
}

export function similarity(a: string, b: string) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const distance = levenshtein(a, b);
  return 1 - distance / Math.max(a.length, b.length);
}

function levenshtein(a: string, b: string) {
  const matrix = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j += 1) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return matrix[a.length][b.length];
}

function pushIssue(
  issues: ValidationIssue[],
  row: UploadedRow,
  issueType: ValidationIssue["issue_type"],
  code: string,
  field: string,
  message: string,
  rawValue: unknown,
) {
  issues.push({
    row_number: row.row_number,
    issue_type: issueType,
    issue_code: code,
    field_name: field,
    message,
    raw_value: rawValue === null || rawValue === undefined ? null : String(rawValue),
  });
}
