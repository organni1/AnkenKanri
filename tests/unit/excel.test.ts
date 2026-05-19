import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import * as XLSX from "xlsx";
import { buildReportWorkbook } from "@/lib/export/excel";
import { templateCsv, templateWorkbookBuffer } from "@/lib/excel/parser";
import { ensureSampleDiagnosis } from "@/lib/store";

describe("excel templates and exports", () => {
  it("generates CSV and XLSX templates with the standard columns and transactions sheet", () => {
    const csv = templateCsv();
    expect(csv).toContain("project_name");
    expect(csv).toContain("transaction_type");

    const workbook = XLSX.read(templateWorkbookBuffer(), { type: "buffer" });
    expect(workbook.SheetNames).toContain("transactions");
  });

  it("exports the paid report workbook with all required sheets", async () => {
    const buffer = await buildReportWorkbook(ensureSampleDiagnosis());
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      "Summary",
      "Project PL",
      "Alerts",
      "Unbilled",
      "Unpaid",
      "Validation Issues",
      "Similar Names",
      "Raw Data",
    ]);
  });
});
