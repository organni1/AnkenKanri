import ExcelJS from "exceljs";
import type { DiagnosisResult } from "@/lib/types";

export async function buildReportWorkbook(diagnosis: DiagnosisResult) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Project Profit AI Checker";
  workbook.created = new Date();

  const summary = workbook.addWorksheet("Summary");
  summary.addRows([
    ["Report Name", "案件収支 詳細診断レポート"],
    ["Company", "株式会社サンプル"],
    ["Period", diagnosis.period],
    ["Generated At", new Date().toISOString()],
    ["Uploaded File", diagnosis.upload_id],
    ["Total Rows", diagnosis.raw_rows.length],
    ["Total Projects", diagnosis.summary.project_count],
    ["Total Revenue", diagnosis.summary.total_revenue],
    ["Total Outsourcing Cost", diagnosis.summary.total_outsourcing_cost],
    ["Total Expense", diagnosis.summary.total_expense],
    ["Total Cost", diagnosis.summary.total_cost],
    ["Gross Profit", diagnosis.summary.gross_profit],
    ["Gross Profit Rate", diagnosis.summary.gross_profit_rate],
    ["Red Projects", diagnosis.issue_counts.red_project_count],
    ["Low Margin Projects", diagnosis.issue_counts.low_margin_project_count],
    ["Unbilled Amount", diagnosis.unbilled_items.reduce((total, row) => total + (row.amount ?? 0), 0)],
    ["Unpaid Amount", diagnosis.unpaid_items.reduce((total, row) => total + (row.amount ?? 0), 0)],
    ["DeepSeek AI Comment", diagnosis.ai_comment?.overall_summary ?? ""],
  ]);
  formatKeyValueSheet(summary);

  addTableSheet(workbook, "Project PL", [
    "Project Name",
    "Client Name",
    "Revenue",
    "Outsourcing Cost",
    "Expense",
    "Total Cost",
    "Gross Profit",
    "Gross Profit Rate",
    "Unbilled Amount",
    "Unpaid Amount",
    "Transaction Count",
    "Status",
  ], diagnosis.project_summaries.map((project) => [
    project.project_name,
    project.client_name,
    project.revenue_total,
    project.outsourcing_cost_total,
    project.expense_total,
    project.cost_total,
    project.gross_profit,
    project.gross_profit_rate,
    project.unbilled_amount,
    project.unpaid_cost_amount,
    project.transaction_count,
    project.status,
  ]));

  addTableSheet(workbook, "Alerts", ["Severity", "Alert Type", "Project Name", "Message", "Amount", "Recommended Action"], diagnosis.alerts.map((alert) => [
    alert.severity,
    alert.alert_type,
    alert.project_name ?? "",
    alert.message,
    alert.amount ?? "",
    recommendedAction(alert.alert_type),
  ]));

  addTableSheet(workbook, "Unbilled", ["Row Number", "Project Name", "Client Name", "Transaction Date", "Amount", "Due Date", "Person In Charge", "Invoice No", "Memo"], diagnosis.unbilled_items.map((row) => [
    row.row_number,
    row.project_name,
    row.client_name,
    row.transaction_date,
    row.amount,
    row.due_date,
    row.person_in_charge,
    row.invoice_no,
    row.memo,
  ]));

  addTableSheet(workbook, "Unpaid", ["Row Number", "Project Name", "Type", "Vendor / Partner", "Transaction Date", "Amount", "Due Date", "Person In Charge", "Memo"], diagnosis.unpaid_items.map((row) => [
    row.row_number,
    row.project_name,
    row.transaction_type,
    row.vendor_or_partner,
    row.transaction_date,
    row.amount,
    row.due_date,
    row.person_in_charge,
    row.memo,
  ]));

  addTableSheet(workbook, "Validation Issues", ["Row Number", "Issue Type", "Issue Code", "Field Name", "Message", "Raw Value"], diagnosis.validation_issues.map((issue) => [
    issue.row_number,
    issue.issue_type,
    issue.issue_code,
    issue.field_name,
    issue.message,
    issue.raw_value ?? "",
  ]));

  addTableSheet(workbook, "Similar Names", ["Project Name A", "Project Name B", "Similarity Score", "Message"], diagnosis.similar_project_names.map((item) => [
    item.project_name_a,
    item.project_name_b,
    item.similarity_score,
    item.message,
  ]));

  addTableSheet(workbook, "Raw Data", [
    "Row Number",
    "Project Name",
    "Client Name",
    "Type",
    "Transaction Date",
    "Amount",
    "Status",
    "Vendor / Partner",
    "Person In Charge",
    "Invoice No",
    "Due Date",
    "Memo",
  ], diagnosis.raw_rows.map((row) => [
    row.row_number,
    row.project_name,
    row.client_name,
    row.transaction_type,
    row.transaction_date,
    row.amount,
    row.status,
    row.vendor_or_partner,
    row.person_in_charge,
    row.invoice_no,
    row.due_date,
    row.memo,
  ]));

  return workbook.xlsx.writeBuffer();
}

function addTableSheet(workbook: ExcelJS.Workbook, name: string, headers: string[], rows: unknown[][]) {
  const worksheet = workbook.addWorksheet(name);
  worksheet.addRow(headers);
  rows.forEach((row) => worksheet.addRow(row));
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, worksheet.rowCount), column: headers.length },
  };
  worksheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  worksheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
  worksheet.columns.forEach((column) => {
    column.width = 18;
    if (String(column.header).toLowerCase().includes("rate")) column.numFmt = "0.0%";
    if (["Amount", "Revenue", "Cost", "Profit"].some((keyword) => String(column.header).includes(keyword))) column.numFmt = "#,##0";
  });
}

function formatKeyValueSheet(worksheet: ExcelJS.Worksheet) {
  worksheet.getColumn(1).width = 28;
  worksheet.getColumn(2).width = 60;
  worksheet.getColumn(1).font = { bold: true };
  worksheet.getCell("B13").numFmt = "0.0%";
}

function recommendedAction(alertType: string) {
  const map: Record<string, string> = {
    "ALT-01": "原価内訳と追加請求可否を確認してください。",
    "ALT-02": "見積基準とスコープを見直してください。",
    "ALT-03": "請求状況を確認してください。",
    "ALT-04": "支払予定と資金繰りを確認してください。",
  };
  return map[alertType] ?? "担当者が内容を確認してください。";
}
