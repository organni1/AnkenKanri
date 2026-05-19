import { describe, expect, it } from "vitest";
import { normalizeRawRow, validateRows } from "@/lib/validation/rules";

describe("validation rules", () => {
  it("blocks diagnosis when required fields and allowed values are invalid", () => {
    const rows = [
      normalizeRawRow(
        {
          project_name: "",
          transaction_type: "その他",
          transaction_date: "not-a-date",
          amount: "abc",
          status: "未払い",
        },
        2,
      ),
    ];

    const issues = validateRows(rows, new Date("2026-05-17T00:00:00Z"));
    expect(issues.filter((issue) => issue.issue_type === "error").map((issue) => issue.issue_code)).toEqual(
      expect.arrayContaining(["VAL-E01", "VAL-E03", "VAL-E05", "VAL-E07"]),
    );
  });

  it("allows warning-only rows to proceed", () => {
    const rows = [
      normalizeRawRow(
        {
          project_name: "A社LP制作",
          client_name: "",
          transaction_type: "売上",
          transaction_date: "2026-05-01",
          amount: 0,
          status: "請求済",
          invoice_no: "",
          due_date: "2026-05-01",
        },
        2,
      ),
    ];

    const issues = validateRows(rows, new Date("2026-05-17T00:00:00Z"));
    expect(issues.some((issue) => issue.issue_type === "error")).toBe(false);
    expect(issues.map((issue) => issue.issue_code)).toEqual(expect.arrayContaining(["VAL-W01", "VAL-W03", "VAL-W05"]));
  });
});
