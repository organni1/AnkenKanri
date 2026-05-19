import { z } from "zod";
import type { AiComment, DiagnosisResult } from "@/lib/types";
import { formatCurrency, formatPercent } from "@/lib/utils";

const aiCommentSchema = z.object({
  overall_summary: z.string(),
  key_risks: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      severity: z.enum(["high", "medium", "low", "info"]),
    }),
  ),
  projects_to_review: z.array(
    z.object({
      project_name: z.string(),
      reason: z.string(),
      recommended_action: z.string(),
    }),
  ),
  recommended_actions: z.array(z.string()),
});

export function buildDeepSeekInput(diagnosis: DiagnosisResult) {
  const topRiskProjects = diagnosis.project_summaries
    .filter((project) => project.gross_profit < 0 || (project.gross_profit_rate !== null && project.gross_profit_rate < diagnosis.gross_margin_threshold))
    .slice(0, 5)
    .map((project) => ({
      project_name: project.project_name,
      client_name: project.client_name,
      revenue_total: project.revenue_total,
      cost_total: project.cost_total,
      gross_profit: project.gross_profit,
      gross_profit_rate: project.gross_profit_rate,
      risk_type: project.gross_profit < 0 ? "red_project" : "low_margin_project",
    }));

  return {
    language: "ja",
    currency: diagnosis.currency,
    period: diagnosis.period,
    company_profile: {
      company_name: "株式会社サンプル",
      industry: "creative_services",
      employee_size: "1-10",
    },
    thresholds: { low_margin_rate: diagnosis.gross_margin_threshold },
    summary: {
      total_revenue: diagnosis.summary.total_revenue,
      total_outsourcing_cost: diagnosis.summary.total_outsourcing_cost,
      total_expense: diagnosis.summary.total_expense,
      total_cost: diagnosis.summary.total_cost,
      gross_profit: diagnosis.summary.gross_profit,
      gross_profit_rate: diagnosis.summary.gross_profit_rate,
      project_count: diagnosis.summary.project_count,
      transaction_count: diagnosis.summary.transaction_count,
    },
    issue_counts: diagnosis.issue_counts,
    top_risk_projects: topRiskProjects,
    unbilled_summary: {
      total_unbilled_amount: diagnosis.unbilled_items.reduce((total, row) => total + (row.amount ?? 0), 0),
      top_unbilled_items: diagnosis.unbilled_items.slice(0, 5).map((row) => ({
        project_name: row.project_name,
        client_name: row.client_name,
        amount: row.amount,
        due_date: row.due_date,
      })),
    },
    unpaid_summary: {
      total_unpaid_amount: diagnosis.unpaid_items.reduce((total, row) => total + (row.amount ?? 0), 0),
      top_unpaid_items: diagnosis.unpaid_items.slice(0, 5).map((row) => ({
        project_name: row.project_name,
        vendor_or_partner: row.vendor_or_partner,
        amount: row.amount,
        due_date: row.due_date,
      })),
    },
  };
}

export async function generateDeepSeekComment(diagnosis: DiagnosisResult): Promise<AiComment> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  const model = process.env.DEEPSEEK_MODEL || "deepseek-chat";
  const inputJson = buildDeepSeekInput(diagnosis);

  if (!apiKey) {
    return fallbackComment(diagnosis, "DEEPSEEK_API_KEY is not configured");
  }

  try {
    const response = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are a finance operations assistant for small project-based businesses.\nYour role is to explain project profitability analysis in clear, practical Japanese.\n\nRules:\n- Do not recalculate numbers.\n- Use only the provided JSON data.\n- Do not invent projects, amounts, clients, or dates.\n- Focus on project profitability, red projects, low-margin projects, unbilled revenue, and unpaid costs.\n- Write for a small business owner, not for an accountant.\n- Keep the tone professional, concise, and actionable.\n- Return valid JSON only.",
          },
          {
            role: "user",
            content: `以下の案件収支診断データをもとに、日本語で経営者向けの診断コメントを作成してください。\n\n必ず次のJSON形式で返してください。\n- overall_summary\n- key_risks\n- projects_to_review\n- recommended_actions\n\n数値計算は行わず、与えられた数値のみを使ってください。\n存在しない案件名や金額を作らないでください。\n\n診断データ:\n${JSON.stringify(inputJson)}`,
          },
        ],
      }),
    });

    if (!response.ok) throw new Error(`DeepSeek API failed: ${response.status}`);
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    const parsed = aiCommentSchema.parse(JSON.parse(content));
    return { ...parsed, status: "generated" };
  } catch (error) {
    return fallbackComment(diagnosis, error instanceof Error ? error.message : "DeepSeek generation failed");
  }
}

function fallbackComment(diagnosis: DiagnosisResult, errorMessage: string): AiComment {
  return {
    overall_summary: `DeepSeekコメント生成に失敗しました。数値レポートは利用できます。総売上は${formatCurrency(
      diagnosis.summary.total_revenue,
      diagnosis.currency,
    )}、粗利率は${formatPercent(diagnosis.summary.gross_profit_rate)}です。`,
    key_risks: [],
    projects_to_review: [],
    recommended_actions: ["数値レポートを確認し、赤字案件・未請求・未払いを優先して確認してください。"],
    status: "failed",
    error_message: errorMessage,
  };
}
