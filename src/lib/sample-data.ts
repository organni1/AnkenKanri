import type { UploadedRow } from "@/lib/types";
import { normalizeProjectName } from "@/lib/utils";

const rawRows = [
  ["Webサイトリニューアル", "株式会社サンプル", "売上", "2026-05-01", 6800000, "入金済", "", "山田", "INV-2026-001", "2026-05-31", "制作一式"],
  ["Webサイトリニューアル", "株式会社サンプル", "外注費", "2026-05-08", 4120000, "支払済", "外注先A", "山田", "", "2026-05-25", "デザイン外注"],
  ["新規ECサイト構築", "株式会社サンプル", "売上", "2026-05-03", 4950000, "請求済", "", "佐藤", "INV-2026-002", "2026-05-25", ""],
  ["新規ECサイト構築", "株式会社サンプル", "外注費", "2026-05-11", 4780000, "未払い", "開発パートナーB", "佐藤", "", "2026-05-20", ""],
  ["業務システム開発", "D株式会社", "売上", "2026-05-07", 7600000, "未請求", "", "鈴木", "", "2026-05-28", "追加要件あり"],
  ["業務システム開発", "D株式会社", "外注費", "2026-05-13", 8120000, "未払い", "外注先X株式会社", "鈴木", "", "2026-05-15", ""],
  ["LP制作", "E株式会社", "売上", "2026-05-04", 1200000, "入金済", "", "田中", "INV-2026-004", "2026-05-31", ""],
  ["LP制作", "E株式会社", "経費", "2026-05-09", 520000, "支払済", "広告素材ストック", "田中", "", "2026-05-29", ""],
  ["アプリ保守運用", "B株式会社", "売上", "2026-05-05", 850000, "未請求", "", "山田", "", "2026-05-30", ""],
  ["アプリ保守運用", "B株式会社", "外注費", "2026-05-12", 620000, "未払い", "保守パートナー", "山田", "", "2026-05-30", ""],
  ["アプリ保守 運用", "B株式会社", "経費", "2026-05-12", 620000, "未払い", "保守パートナー", "山田", "", "2026-05-30", "類似案件名サンプル"],
];

const typeMap = { 売上: "revenue", 外注費: "outsourcing_cost", 経費: "expense" } as const;
const statusMap = { 未請求: "unbilled", 請求済: "billed", 入金済: "paid_by_client", 未払い: "unpaid", 支払済: "paid_to_vendor" } as const;

export const sampleRows: UploadedRow[] = rawRows.map((row, index) => {
  const projectName = String(row[0]);
  return {
    row_number: index + 2,
    project_name: projectName,
    normalized_project_name: normalizeProjectName(projectName),
    client_name: String(row[1]),
    transaction_type: typeMap[row[2] as keyof typeof typeMap],
    transaction_date: String(row[3]),
    amount: Number(row[4]),
    status: statusMap[row[5] as keyof typeof statusMap],
    vendor_or_partner: String(row[6]),
    person_in_charge: String(row[7]),
    invoice_no: String(row[8]),
    due_date: String(row[9]),
    memo: String(row[10]),
    transaction_id: `SAMPLE-${index + 1}`,
    raw_json: {},
  };
});
