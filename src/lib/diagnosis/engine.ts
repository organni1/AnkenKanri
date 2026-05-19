import type { Alert, DiagnosisResult, ProjectSummary, SimilarProjectName, UploadedRow, ValidationIssue } from "@/lib/types";
import { generateId, normalizeProjectName } from "@/lib/utils";
import { similarity } from "@/lib/validation/rules";

export function runDiagnosis(input: {
  upload_id: string;
  company_id: string;
  user_id: string;
  period: string;
  currency: string;
  gross_margin_threshold: number;
  rows: UploadedRow[];
  validation_issues: ValidationIssue[];
}): DiagnosisResult {
  const projectMap = new Map<string, ProjectSummary>();

  for (const row of input.rows) {
    if (!row.project_name || row.amount === null || !row.transaction_type || !row.status) continue;
    const current =
      projectMap.get(row.project_name) ??
      ({
        project_name: row.project_name,
        client_name: row.client_name,
        revenue_total: 0,
        outsourcing_cost_total: 0,
        expense_total: 0,
        cost_total: 0,
        gross_profit: 0,
        gross_profit_rate: null,
        unbilled_amount: 0,
        unpaid_cost_amount: 0,
        transaction_count: 0,
        status: "ok",
      } satisfies ProjectSummary);

    if (!current.client_name && row.client_name) current.client_name = row.client_name;
    if (row.transaction_type === "revenue") current.revenue_total += row.amount;
    if (row.transaction_type === "outsourcing_cost") current.outsourcing_cost_total += row.amount;
    if (row.transaction_type === "expense") current.expense_total += row.amount;
    if (row.transaction_type === "revenue" && row.status === "unbilled") current.unbilled_amount += row.amount;
    if ((row.transaction_type === "outsourcing_cost" || row.transaction_type === "expense") && row.status === "unpaid") {
      current.unpaid_cost_amount += row.amount;
    }
    current.transaction_count += 1;
    projectMap.set(row.project_name, current);
  }

  const projectSummaries = Array.from(projectMap.values()).map((project) => {
    const costTotal = project.outsourcing_cost_total + project.expense_total;
    const grossProfit = project.revenue_total - costTotal;
    const rate = project.revenue_total === 0 ? null : grossProfit / project.revenue_total;
    return {
      ...project,
      cost_total: costTotal,
      gross_profit: grossProfit,
      gross_profit_rate: rate,
      status: grossProfit < 0 ? "red" : rate !== null && rate < input.gross_margin_threshold ? "low_margin" : "ok",
    } satisfies ProjectSummary;
  });

  const duplicateGroups = detectDuplicateGroups(input.rows);
  const similarProjectNames = detectSimilarProjectNames(input.rows);
  const alerts = buildAlerts(projectSummaries, input.rows, duplicateGroups, similarProjectNames, input.gross_margin_threshold);

  const totalRevenue = sum(projectSummaries.map((project) => project.revenue_total));
  const totalOutsourcingCost = sum(projectSummaries.map((project) => project.outsourcing_cost_total));
  const totalExpense = sum(projectSummaries.map((project) => project.expense_total));
  const totalCost = totalOutsourcingCost + totalExpense;
  const grossProfit = totalRevenue - totalCost;
  const unbilledItems = input.rows.filter((row) => row.transaction_type === "revenue" && row.status === "unbilled");
  const unpaidItems = input.rows.filter((row) => (row.transaction_type === "outsourcing_cost" || row.transaction_type === "expense") && row.status === "unpaid");

  return {
    diagnosis_run_id: generateId("diagnosis"),
    upload_id: input.upload_id,
    company_id: input.company_id,
    user_id: input.user_id,
    period: input.period,
    currency: input.currency,
    gross_margin_threshold: input.gross_margin_threshold,
    is_paid: false,
    created_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
    summary: {
      total_revenue: totalRevenue,
      total_outsourcing_cost: totalOutsourcingCost,
      total_expense: totalExpense,
      total_cost: totalCost,
      gross_profit: grossProfit,
      gross_profit_rate: totalRevenue === 0 ? null : grossProfit / totalRevenue,
      project_count: projectSummaries.length,
      transaction_count: input.rows.length,
      alert_count: alerts.length,
      validation_issue_count: input.validation_issues.length,
    },
    issue_counts: {
      red_project_count: projectSummaries.filter((project) => project.gross_profit < 0).length,
      low_margin_project_count: projectSummaries.filter((project) => project.gross_profit_rate !== null && project.gross_profit_rate < input.gross_margin_threshold).length,
      unbilled_item_count: unbilledItems.length,
      unpaid_item_count: unpaidItems.length,
      duplicate_candidate_count: duplicateGroups.reduce((count, group) => count + group.length, 0),
      similar_project_name_count: similarProjectNames.length,
    },
    project_summaries: projectSummaries.sort((a, b) => b.revenue_total - a.revenue_total),
    alerts,
    unbilled_items: unbilledItems,
    unpaid_items: unpaidItems,
    validation_issues: input.validation_issues,
    similar_project_names: similarProjectNames,
    raw_rows: input.rows,
    ai_comment: null,
  };
}

function buildAlerts(
  projects: ProjectSummary[],
  rows: UploadedRow[],
  duplicateGroups: UploadedRow[][],
  similarNames: SimilarProjectName[],
  threshold: number,
): Alert[] {
  const alerts: Alert[] = [];
  const todayText = new Date().toISOString().slice(0, 10);

  for (const project of projects) {
    if (project.gross_profit < 0) alerts.push({ project_name: project.project_name, alert_type: "ALT-01", severity: "high", message: "赤字案件です", amount: project.gross_profit });
    if (project.gross_profit_rate !== null && project.gross_profit_rate < threshold) alerts.push({ project_name: project.project_name, alert_type: "ALT-02", severity: "medium", message: "低粗利案件です", amount: project.gross_profit });
    if (project.unbilled_amount > 0) alerts.push({ project_name: project.project_name, alert_type: "ALT-03", severity: "high", message: "未請求があります", amount: project.unbilled_amount });
    if (project.unpaid_cost_amount > 0) alerts.push({ project_name: project.project_name, alert_type: "ALT-04", severity: "medium", message: "未払いがあります", amount: project.unpaid_cost_amount });
    if (project.revenue_total === 0 && project.cost_total > 0) alerts.push({ project_name: project.project_name, alert_type: "ALT-05", severity: "high", message: "売上なしで原価があります", amount: project.cost_total });
    if (project.revenue_total > 0 && project.cost_total === 0) alerts.push({ project_name: project.project_name, alert_type: "ALT-06", severity: "info", message: "原価なし売上があります", amount: project.revenue_total });
  }

  for (const group of duplicateGroups) {
    alerts.push({ project_name: group[0].project_name, alert_type: "ALT-07", severity: "medium", message: `重複明細候補が${group.length}件あります`, amount: group[0].amount });
  }
  for (const item of similarNames) {
    alerts.push({ project_name: item.project_name_a, alert_type: "ALT-08", severity: "medium", message: item.message });
  }
  for (const row of rows) {
    if (row.due_date && row.due_date < todayText && row.status === "unbilled") {
      alerts.push({ project_name: row.project_name, alert_type: "ALT-09", severity: "high", message: "期限超過の未請求です", amount: row.amount });
    }
    if (row.due_date && row.due_date < todayText && row.status === "unpaid") {
      alerts.push({ project_name: row.project_name, alert_type: "ALT-10", severity: "medium", message: "期限超過の未払いです", amount: row.amount });
    }
  }
  return alerts;
}

function detectDuplicateGroups(rows: UploadedRow[]) {
  const groups = new Map<string, UploadedRow[]>();
  for (const row of rows) {
    if (!row.project_name || !row.transaction_type || !row.transaction_date || row.amount === null) continue;
    const key = [row.project_name, row.transaction_type, row.transaction_date, row.amount, row.vendor_or_partner || ""].join("|");
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return Array.from(groups.values()).filter((group) => group.length > 1);
}

function detectSimilarProjectNames(rows: UploadedRow[]) {
  const projects = Array.from(new Set(rows.map((row) => row.project_name).filter(Boolean)));
  const pairs: SimilarProjectName[] = [];
  for (let i = 0; i < projects.length; i += 1) {
    for (let j = i + 1; j < projects.length; j += 1) {
      const score = similarity(normalizeProjectName(projects[i]), normalizeProjectName(projects[j]));
      if (score >= 0.85 && projects[i] !== projects[j]) {
        pairs.push({
          project_name_a: projects[i],
          project_name_b: projects[j],
          similarity_score: Number(score.toFixed(3)),
          message: "同一案件の可能性があります。v1.0では自動統合せず候補表示のみ行います。",
        });
      }
    }
  }
  return pairs;
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}
