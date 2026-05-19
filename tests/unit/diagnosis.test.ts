import { describe, expect, it } from "vitest";
import { runDiagnosis } from "@/lib/diagnosis/engine";
import type { UploadedRow } from "@/lib/types";
import { normalizeProjectName } from "@/lib/utils";
import { validateRows } from "@/lib/validation/rules";

function row(partial: Partial<UploadedRow> & { row_number: number; project_name: string; amount: number }): UploadedRow {
  return {
    row_number: partial.row_number,
    project_name: partial.project_name,
    normalized_project_name: normalizeProjectName(partial.project_name),
    client_name: partial.client_name ?? "A社",
    transaction_type: partial.transaction_type ?? "revenue",
    transaction_date: partial.transaction_date ?? "2026-05-01",
    amount: partial.amount,
    status: partial.status ?? "paid_by_client",
    vendor_or_partner: partial.vendor_or_partner ?? "",
    person_in_charge: partial.person_in_charge ?? "山田",
    invoice_no: partial.invoice_no ?? "INV-001",
    due_date: partial.due_date ?? "2026-05-31",
    memo: partial.memo ?? "",
    transaction_id: partial.transaction_id ?? `T-${partial.row_number}`,
    raw_json: {
      project_name: partial.project_name,
      client_name: partial.client_name ?? "A社",
      transaction_type: partial.transaction_type === "outsourcing_cost" ? "外注費" : partial.transaction_type === "expense" ? "経費" : "売上",
      transaction_date: partial.transaction_date ?? "2026-05-01",
      amount: partial.amount,
      status: partial.status === "unpaid" ? "未払い" : partial.status === "paid_to_vendor" ? "支払済" : partial.status === "unbilled" ? "未請求" : "入金済",
      vendor_or_partner: partial.vendor_or_partner ?? "",
      person_in_charge: partial.person_in_charge ?? "山田",
      invoice_no: partial.invoice_no ?? "INV-001",
      due_date: partial.due_date ?? "2026-05-31",
      memo: partial.memo ?? "",
    },
  };
}

describe("diagnosis engine", () => {
  it("aggregates project PL and detects red, low margin, unbilled, unpaid, duplicate, and similar names", () => {
    const rows = [
      row({ row_number: 2, project_name: "A社LP制作", transaction_type: "revenue", amount: 1000, status: "unbilled" }),
      row({ row_number: 3, project_name: "A社LP制作", transaction_type: "outsourcing_cost", amount: 1200, status: "unpaid", vendor_or_partner: "外注A" }),
      row({ row_number: 4, project_name: "B社動画制作", transaction_type: "revenue", amount: 1000, status: "paid_by_client" }),
      row({ row_number: 5, project_name: "B社動画制作", transaction_type: "expense", amount: 850, status: "paid_to_vendor" }),
      row({ row_number: 6, project_name: "保守運用", transaction_type: "expense", amount: 100, status: "unpaid", vendor_or_partner: "外注B" }),
      row({ row_number: 7, project_name: "保守 運用", transaction_type: "expense", amount: 100, status: "unpaid", vendor_or_partner: "外注B" }),
      row({ row_number: 8, project_name: "重複案件", transaction_type: "expense", amount: 100, status: "unpaid", vendor_or_partner: "外注C" }),
      row({ row_number: 9, project_name: "重複案件", transaction_type: "expense", amount: 100, status: "unpaid", vendor_or_partner: "外注C" }),
    ];
    const validationIssues = validateRows(rows, new Date("2026-05-17T00:00:00Z"));
    const result = runDiagnosis({
      upload_id: "upload",
      company_id: "company",
      user_id: "user",
      period: "2026-05",
      currency: "JPY",
      gross_margin_threshold: 0.2,
      rows,
      validation_issues: validationIssues,
    });

    expect(result.summary.total_revenue).toBe(2000);
    expect(result.summary.total_cost).toBe(2450);
    expect(result.summary.gross_profit).toBe(-450);
    expect(result.project_summaries.find((project) => project.project_name === "A社LP制作")?.gross_profit).toBe(-200);
    expect(result.issue_counts.red_project_count).toBeGreaterThanOrEqual(1);
    expect(result.issue_counts.low_margin_project_count).toBeGreaterThanOrEqual(2);
    expect(result.issue_counts.unbilled_item_count).toBe(1);
    expect(result.issue_counts.unpaid_item_count).toBe(5);
    expect(result.issue_counts.duplicate_candidate_count).toBe(2);
    expect(result.issue_counts.similar_project_name_count).toBeGreaterThanOrEqual(1);
    expect(result.alerts.map((alert) => alert.alert_type)).toEqual(expect.arrayContaining(["ALT-01", "ALT-02", "ALT-03", "ALT-04", "ALT-07", "ALT-08"]));
  });

  it("uses null gross profit rate when revenue is zero", () => {
    const result = runDiagnosis({
      upload_id: "upload",
      company_id: "company",
      user_id: "user",
      period: "2026-05",
      currency: "JPY",
      gross_margin_threshold: 0.2,
      rows: [row({ row_number: 2, project_name: "原価のみ案件", transaction_type: "expense", amount: 500, status: "paid_to_vendor" })],
      validation_issues: [],
    });

    expect(result.summary.gross_profit_rate).toBeNull();
    expect(result.project_summaries[0].gross_profit_rate).toBeNull();
    expect(result.alerts.map((alert) => alert.alert_type)).toContain("ALT-05");
  });
});
