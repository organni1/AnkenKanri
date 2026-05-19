import * as XLSX from "xlsx";
import type { UploadedRow } from "@/lib/types";
import { normalizeRawRow, templateColumns } from "@/lib/validation/rules";

export async function parseUploadFile(file: File): Promise<UploadedRow[]> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const fileName = file.name.toLowerCase();

  if (fileName.endsWith(".csv")) {
    const csvText = buffer.toString("utf8").replace(/^\uFEFF/, "");
    const workbook = XLSX.read(csvText, { type: "string" });
    const firstSheet = workbook.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheet], { defval: "" });
    return normalizeSheetRows(rows);
  }

  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  if (!workbook.SheetNames.includes("transactions")) {
    throw new Error("Excelファイルには transactions シートが必要です");
  }

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets.transactions, { defval: "" });
  return normalizeSheetRows(rows);
}

export function templateCsv() {
  const exampleRows = [
    ["A社LP制作", "A社", "売上", "2026-05-01", 300000, "未請求", "", "山田", "", "2026-05-31", "初回請求予定", "T-001"],
    ["A社LP制作", "A社", "外注費", "2026-05-10", 120000, "未払い", "デザインB", "山田", "", "2026-05-30", "デザイン外注", "T-002"],
  ];
  return [templateColumns, ...exampleRows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");
}

export function templateWorkbookBuffer() {
  const worksheet = XLSX.utils.aoa_to_sheet([
    templateColumns,
    ["A社LP制作", "A社", "売上", "2026-05-01", 300000, "未請求", "", "山田", "", "2026-05-31", "初回請求予定", "T-001"],
    ["A社LP制作", "A社", "外注費", "2026-05-10", 120000, "未払い", "デザインB", "山田", "", "2026-05-30", "デザイン外注", "T-002"],
    ["B社動画制作", "B社", "経費", "2026-05-12", 50000, "支払済", "素材サイト", "佐藤", "", "2026-05-20", "素材購入", "T-003"],
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "transactions");
  return XLSX.write(workbook, { bookType: "xlsx", type: "buffer" }) as Buffer;
}

function normalizeSheetRows(rows: Record<string, unknown>[]) {
  return rows.map((row, index) => normalizeRawRow(stripBomFromKeys(row), index + 2));
}

function stripBomFromKeys(row: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key.replace(/^\uFEFF|^\u00ef\u00bb\u00bf/, ""), value]),
  );
}
