import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createAdminClient, hasSupabaseEnv } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AiComment, Alert, DiagnosisResult, ProjectSummary, SimilarProjectName, UploadedRow, UploadRecord, ValidationIssue } from "@/lib/types";
import { runDiagnosis } from "@/lib/diagnosis/engine";
import { buildDeepSeekInput } from "@/lib/deepseek/client";

type CompanyContext = {
  company_id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  company_name: string;
  industry: string | null;
  default_currency: string;
  gross_margin_threshold: number;
  role: string;
};

type SupabaseContext = {
  client: SupabaseClient;
  admin: SupabaseClient;
  user: User;
  company: CompanyContext;
};

type DbRecord = Record<string, unknown>;
type DbMutationResult = { error: unknown };

export async function getSupabaseContext(): Promise<SupabaseContext | null> {
  if (!hasSupabaseEnv()) return null;
  const client = await createServerSupabaseClient();
  const admin = createAdminClient() ?? client;
  if (!client || !admin) return null;

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) return null;

  const { data: membership, error: membershipError } = await admin
    .from("company_users")
    .select("company_id, role")
    .eq("user_id", userData.user.id)
    .limit(1)
    .maybeSingle();
  if (membershipError || !membership) return null;

  const { data: profile } = await admin
    .from("profiles")
    .select("email, name")
    .eq("id", userData.user.id)
    .maybeSingle();

  const { data: company, error: companyError } = await admin
    .from("companies")
    .select("id, name, industry, default_currency, gross_margin_threshold")
    .eq("id", membership.company_id)
    .single();
  if (companyError || !company) return null;

  return {
    client,
    admin,
    user: userData.user,
    company: {
      company_id: company.id,
      user_id: userData.user.id,
      user_name: text(profile?.name) || text(userData.user.user_metadata?.name) || text(userData.user.email),
      user_email: text(profile?.email) || text(userData.user.email),
      company_name: company.name,
      industry: company.industry,
      default_currency: company.default_currency ?? "JPY",
      gross_margin_threshold: Number(company.gross_margin_threshold ?? 0.2),
      role: text(membership.role) || "member",
    },
  };
}

export function isSupabaseDataMode() {
  return hasSupabaseEnv();
}

export async function getSupabaseAccountContext() {
  const context = await getSupabaseContext();
  if (!context) return null;
  return {
    user_id: context.company.user_id,
    user_name: context.company.user_name,
    user_email: context.company.user_email,
    company_id: context.company.company_id,
    company_name: context.company.company_name,
    industry: context.company.industry,
    default_currency: context.company.default_currency,
    gross_margin_threshold: context.company.gross_margin_threshold,
    role: context.company.role,
  };
}

export async function createSupabaseUpload(input: {
  file: File;
  rows: UploadedRow[];
  validation_issues: ValidationIssue[];
  period: string;
  currency: string;
  gross_margin_threshold: number;
  delete_original_after_processing: boolean;
}) {
  const context = await getSupabaseContext();
  if (!context) return null;
  const { admin, company } = context;
  const fileType = input.file.name.toLowerCase().endsWith(".csv") ? "csv" : "xlsx";
  let filePath: string | null = null;

  if (!input.delete_original_after_processing) {
    filePath = `${company.company_id}/${Date.now()}-${sanitizeFileName(input.file.name)}`;
    const { error: storageError } = await admin.storage.from("project-uploads").upload(filePath, input.file, {
      upsert: false,
      contentType: input.file.type || "application/octet-stream",
    });
    if (storageError) throw storageError;
  }

  const { data: upload, error: uploadError } = await admin
    .from("uploads")
    .insert({
      company_id: company.company_id,
      user_id: company.user_id,
      original_file_name: input.file.name,
      file_path: filePath,
      file_type: fileType,
      row_count: input.rows.length,
      period: input.period,
      currency: input.currency,
      gross_margin_threshold: input.gross_margin_threshold,
      delete_original_after_processing: input.delete_original_after_processing,
      status: "parsed",
    })
    .select("id, created_at")
    .single();
  if (uploadError) throw uploadError;

  if (input.rows.length) {
    const { error: rowsError } = await admin.from("uploaded_rows").insert(
      input.rows.map((row) => ({
        upload_id: upload.id,
        company_id: company.company_id,
        row_number: row.row_number,
        project_name: row.project_name,
        normalized_project_name: row.normalized_project_name,
        client_name: row.client_name,
        transaction_type: row.transaction_type || null,
        transaction_date: row.transaction_date,
        amount: row.amount,
        status: row.status || null,
        vendor_or_partner: row.vendor_or_partner,
        person_in_charge: row.person_in_charge,
        invoice_no: row.invoice_no,
        due_date: row.due_date,
        memo: row.memo,
        transaction_id: row.transaction_id,
        raw_json: row.raw_json,
      })),
    );
    if (rowsError) throw rowsError;
  }

  if (input.validation_issues.length) {
    await insertValidationIssues(admin, upload.id, company.company_id, input.validation_issues);
  }

  return {
    upload_id: upload.id,
    status: "uploaded",
    file_name: input.file.name,
    row_count: input.rows.length,
  };
}

export async function getSupabaseValidation(uploadId: string) {
  const context = await getSupabaseContext();
  if (!context) return null;
  const { admin, company } = context;
  const { data: upload, error: uploadError } = await admin
    .from("uploads")
    .select("id, row_count")
    .eq("id", uploadId)
    .eq("company_id", company.company_id)
    .single();
  if (uploadError || !upload) return null;
  const { data: issues, error: issuesError } = await admin
    .from("validation_issues")
    .select("row_number, issue_type, issue_code, field_name, message, raw_value")
    .eq("upload_id", uploadId)
    .eq("company_id", company.company_id)
    .order("row_number", { ascending: true });
  if (issuesError) throw issuesError;
  const validationIssues = (issues ?? []) as ValidationIssue[];
  const errorCount = validationIssues.filter((issue) => issue.issue_type === "error").length;
  const warningCount = validationIssues.filter((issue) => issue.issue_type === "warning").length;
  return {
    upload_id: uploadId,
    summary: {
      total_rows: upload.row_count,
      valid_rows: upload.row_count - errorCount,
      error_count: errorCount,
      warning_count: warningCount,
    },
    issues: validationIssues,
    can_run_diagnosis: errorCount === 0,
  };
}

export async function runSupabaseDiagnosis(uploadId: string) {
  const context = await getSupabaseContext();
  if (!context) return null;
  const { admin, company } = context;
  const upload = await getUploadRecord(admin, uploadId, company.company_id);
  if (!upload) return null;
  if (upload.validation_issues.some((issue) => issue.issue_type === "error")) {
    throw new Error("Errorがあるため診断を実行できません");
  }

  const diagnosis = runDiagnosis({
    upload_id: upload.upload_id,
    company_id: upload.company_id,
    user_id: upload.user_id,
    period: upload.period,
    currency: upload.currency,
    gross_margin_threshold: upload.gross_margin_threshold,
    rows: upload.rows,
    validation_issues: upload.validation_issues,
  });

  const { data: diagnosisRun, error: runError } = await admin
    .from("diagnosis_runs")
    .insert({
      upload_id: upload.upload_id,
      company_id: company.company_id,
      user_id: company.user_id,
      status: "completed",
      total_revenue: diagnosis.summary.total_revenue,
      total_outsourcing_cost: diagnosis.summary.total_outsourcing_cost,
      total_expense: diagnosis.summary.total_expense,
      total_cost: diagnosis.summary.total_cost,
      total_gross_profit: diagnosis.summary.gross_profit,
      total_gross_profit_rate: diagnosis.summary.gross_profit_rate,
      project_count: diagnosis.summary.project_count,
      transaction_count: diagnosis.summary.transaction_count,
      alert_count: diagnosis.summary.alert_count,
      validation_issue_count: diagnosis.summary.validation_issue_count,
      is_paid: false,
      completed_at: diagnosis.completed_at,
    })
    .select("id, created_at, completed_at")
    .single();
  if (runError) throw runError;
  diagnosis.diagnosis_run_id = diagnosisRun.id;
  diagnosis.created_at = diagnosisRun.created_at;
  diagnosis.completed_at = diagnosisRun.completed_at ?? diagnosis.completed_at;

  await persistDiagnosisDetails(admin, diagnosis);
  return diagnosis;
}

export async function getSupabaseDiagnosis(id: string): Promise<DiagnosisResult | null> {
  const context = await getSupabaseContext();
  if (!context) return null;
  return getDiagnosisById(context.admin, id, context.company.company_id);
}

export async function getSupabaseRecentDiagnoses() {
  const context = await getSupabaseContext();
  if (!context) return null;
  const { data, error } = await context.admin
    .from("diagnosis_runs")
    .select("id, created_at, total_revenue, total_gross_profit, total_gross_profit_rate, alert_count, is_paid, uploads(period)")
    .eq("company_id", context.company.company_id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return ((data ?? []) as DbRecord[]).map((row) => ({
    diagnosis_run_id: text(row.id),
    period: text(asRecord(row.uploads)?.period),
    created_at: text(row.created_at),
    total_revenue: num(row.total_revenue),
    gross_profit: num(row.total_gross_profit),
    gross_profit_rate: row.total_gross_profit_rate === null ? null : num(row.total_gross_profit_rate),
    alert_count: num(row.alert_count),
    is_paid: Boolean(row.is_paid),
  }));
}

export async function markSupabaseDiagnosisPaid(id: string, stripeSessionId?: string | null, paymentIntentId?: string | null) {
  const context = await getSupabaseContext();
  if (!context) return null;
  const { admin, company } = context;
  const { error: runError } = await admin.from("diagnosis_runs").update({ is_paid: true }).eq("id", id).eq("company_id", company.company_id);
  if (runError) throw runError;
  if (stripeSessionId || paymentIntentId) {
    await admin
      .from("payments")
      .update({
        status: "succeeded",
        stripe_payment_intent_id: paymentIntentId,
      })
      .eq("diagnosis_run_id", id)
      .eq("company_id", company.company_id)
      .eq("stripe_checkout_session_id", stripeSessionId);
  }
  return getDiagnosisById(admin, id, company.company_id);
}

export async function markSupabasePaymentSucceededBySession(stripeSessionId: string, paymentIntentId?: string | null) {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data: payment, error: paymentReadError } = await admin
    .from("payments")
    .select("id, company_id, diagnosis_run_id")
    .eq("stripe_checkout_session_id", stripeSessionId)
    .maybeSingle();
  if (paymentReadError || !payment) return null;

  const { error: paymentError } = await admin
    .from("payments")
    .update({
      status: "succeeded",
      stripe_payment_intent_id: paymentIntentId ?? null,
    })
    .eq("id", payment.id);
  if (paymentError) throw paymentError;

  const { error: runError } = await admin
    .from("diagnosis_runs")
    .update({ is_paid: true })
    .eq("id", payment.diagnosis_run_id)
    .eq("company_id", payment.company_id);
  if (runError) throw runError;

  return true;
}

export async function createSupabasePaymentPending(diagnosisRunId: string, stripeSessionId: string | null) {
  const context = await getSupabaseContext();
  if (!context) return null;
  const { admin, company } = context;
  const { error } = await admin.from("payments").insert({
    company_id: company.company_id,
    user_id: company.user_id,
    diagnosis_run_id: diagnosisRunId,
    stripe_checkout_session_id: stripeSessionId,
    amount: 1980,
    currency: "JPY",
    status: "pending",
  });
  if (error) throw error;
  return true;
}

export async function saveSupabaseAiComment(diagnosis: DiagnosisResult, comment: AiComment) {
  const context = await getSupabaseContext();
  if (!context) return null;
  const outputJson = {
    overall_summary: comment.overall_summary,
    key_risks: comment.key_risks,
    projects_to_review: comment.projects_to_review,
    recommended_actions: comment.recommended_actions,
  };
  const { error } = await context.admin.from("ai_comments").insert({
    diagnosis_run_id: diagnosis.diagnosis_run_id,
    company_id: context.company.company_id,
    provider: "deepseek",
    model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
    input_json: buildDeepSeekInput(diagnosis),
    output_json: outputJson,
    overall_summary: comment.overall_summary,
    status: comment.status === "failed" ? "failed" : "generated",
    error_message: comment.error_message ?? null,
  });
  if (error) throw error;
  return true;
}

async function getUploadRecord(admin: SupabaseClient, uploadId: string, companyId: string): Promise<UploadRecord | null> {
  const { data: upload, error: uploadError } = await admin
    .from("uploads")
    .select("*")
    .eq("id", uploadId)
    .eq("company_id", companyId)
    .single();
  if (uploadError || !upload) return null;
  const { data: rows, error: rowsError } = await admin
    .from("uploaded_rows")
    .select("*")
    .eq("upload_id", uploadId)
    .eq("company_id", companyId)
    .order("row_number", { ascending: true });
  if (rowsError) throw rowsError;
  const { data: issues, error: issuesError } = await admin
    .from("validation_issues")
    .select("row_number, issue_type, issue_code, field_name, message, raw_value")
    .eq("upload_id", uploadId)
    .eq("company_id", companyId)
    .order("row_number", { ascending: true });
  if (issuesError) throw issuesError;
  return {
    upload_id: upload.id,
    company_id: upload.company_id,
    user_id: upload.user_id,
    file_name: upload.original_file_name,
    file_type: upload.file_type,
    row_count: Number(upload.row_count ?? 0),
    period: upload.period,
    currency: upload.currency,
    gross_margin_threshold: Number(upload.gross_margin_threshold ?? 0.2),
    delete_original_after_processing: Boolean(upload.delete_original_after_processing),
    status: upload.status,
    created_at: upload.created_at,
    rows: (rows ?? []).map(dbRowToUploadedRow),
    validation_issues: (issues ?? []) as ValidationIssue[],
  };
}

async function getDiagnosisById(admin: SupabaseClient, id: string, companyId: string): Promise<DiagnosisResult | null> {
  const { data: run, error: runError } = await admin
    .from("diagnosis_runs")
    .select("*, uploads(period, currency, gross_margin_threshold)")
    .eq("id", id)
    .eq("company_id", companyId)
    .single();
  if (runError || !run) return null;
  const upload = await getUploadRecord(admin, run.upload_id, companyId);
  if (!upload) return null;

  const [{ data: projects }, { data: alerts }, { data: similarNames }, { data: aiComments }] = await Promise.all([
    admin.from("project_summaries").select("*").eq("diagnosis_run_id", id).eq("company_id", companyId).order("revenue_total", { ascending: false }),
    admin.from("alerts").select("*").eq("diagnosis_run_id", id).eq("company_id", companyId),
    admin.from("similar_project_names").select("*").eq("diagnosis_run_id", id).eq("company_id", companyId),
    admin.from("ai_comments").select("*").eq("diagnosis_run_id", id).eq("company_id", companyId).order("created_at", { ascending: false }).limit(1),
  ]);

  const projectSummaries = (projects ?? []).map(dbProjectToSummary);
  const alertList = (alerts ?? []).map(dbAlertToAlert);
  const rawRows = upload.rows;
  const unbilledItems = rawRows.filter((row) => row.transaction_type === "revenue" && row.status === "unbilled");
  const unpaidItems = rawRows.filter((row) => (row.transaction_type === "outsourcing_cost" || row.transaction_type === "expense") && row.status === "unpaid");

  return {
    diagnosis_run_id: run.id,
    upload_id: run.upload_id,
    company_id: run.company_id,
    user_id: run.user_id,
    period: run.uploads?.period ?? upload.period,
    currency: run.uploads?.currency ?? upload.currency,
    gross_margin_threshold: Number(run.uploads?.gross_margin_threshold ?? upload.gross_margin_threshold),
    is_paid: Boolean(run.is_paid),
    created_at: run.created_at,
    completed_at: run.completed_at ?? run.created_at,
    summary: {
      total_revenue: Number(run.total_revenue ?? 0),
      total_outsourcing_cost: Number(run.total_outsourcing_cost ?? 0),
      total_expense: Number(run.total_expense ?? 0),
      total_cost: Number(run.total_cost ?? 0),
      gross_profit: Number(run.total_gross_profit ?? 0),
      gross_profit_rate: run.total_gross_profit_rate === null ? null : Number(run.total_gross_profit_rate),
      project_count: Number(run.project_count ?? 0),
      transaction_count: Number(run.transaction_count ?? 0),
      alert_count: Number(run.alert_count ?? 0),
      validation_issue_count: Number(run.validation_issue_count ?? 0),
    },
    issue_counts: {
      red_project_count: projectSummaries.filter((project) => project.gross_profit < 0).length,
      low_margin_project_count: projectSummaries.filter((project) => project.gross_profit_rate !== null && project.gross_profit_rate < Number(run.uploads?.gross_margin_threshold ?? upload.gross_margin_threshold)).length,
      unbilled_item_count: unbilledItems.length,
      unpaid_item_count: unpaidItems.length,
      duplicate_candidate_count: alertList.filter((alert) => alert.alert_type === "ALT-07").length,
      similar_project_name_count: (similarNames ?? []).length,
    },
    project_summaries: projectSummaries,
    alerts: alertList,
    unbilled_items: unbilledItems,
    unpaid_items: unpaidItems,
    validation_issues: upload.validation_issues,
    similar_project_names: (similarNames ?? []).map(dbSimilarToSimilarName),
    raw_rows: rawRows,
    ai_comment: aiComments?.[0] ? dbAiCommentToAiComment(aiComments[0]) : null,
  };
}

async function persistDiagnosisDetails(admin: SupabaseClient, diagnosis: DiagnosisResult) {
  await Promise.all([
    diagnosis.project_summaries.length
      ? admin.from("project_summaries").insert(
          diagnosis.project_summaries.map((project) => ({
            diagnosis_run_id: diagnosis.diagnosis_run_id,
            company_id: diagnosis.company_id,
            project_name: project.project_name,
            client_name: project.client_name,
            revenue_total: project.revenue_total,
            outsourcing_cost_total: project.outsourcing_cost_total,
            expense_total: project.expense_total,
            cost_total: project.cost_total,
            gross_profit: project.gross_profit,
            gross_profit_rate: project.gross_profit_rate,
            unbilled_amount: project.unbilled_amount,
            unpaid_cost_amount: project.unpaid_cost_amount,
            transaction_count: project.transaction_count,
            status: project.status,
          })),
        )
      : Promise.resolve({ error: null }),
    diagnosis.alerts.length
      ? admin.from("alerts").insert(
          diagnosis.alerts.map((alert) => ({
            diagnosis_run_id: diagnosis.diagnosis_run_id,
            company_id: diagnosis.company_id,
            project_name: alert.project_name,
            alert_type: alert.alert_type,
            severity: alert.severity,
            message: alert.message,
            amount: alert.amount ?? null,
          })),
        )
      : Promise.resolve({ error: null }),
    diagnosis.similar_project_names.length
      ? admin.from("similar_project_names").insert(
          diagnosis.similar_project_names.map((item) => ({
            diagnosis_run_id: diagnosis.diagnosis_run_id,
            company_id: diagnosis.company_id,
            project_name_a: item.project_name_a,
            project_name_b: item.project_name_b,
            similarity_score: item.similarity_score,
            message: item.message,
          })),
        )
      : Promise.resolve({ error: null }),
  ]).then((results: DbMutationResult[]) => {
    const failed = results.find((result) => result.error);
    if (failed?.error) throw failed.error;
  });
}

async function insertValidationIssues(admin: SupabaseClient, uploadId: string, companyId: string, issues: ValidationIssue[]) {
  const { error } = await admin.from("validation_issues").insert(
    issues.map((issue) => ({
      upload_id: uploadId,
      company_id: companyId,
      row_number: issue.row_number,
      issue_type: issue.issue_type,
      issue_code: issue.issue_code,
      field_name: issue.field_name,
      message: issue.message,
      raw_value: issue.raw_value ?? null,
    })),
  );
  if (error) throw error;
}

function dbRowToUploadedRow(row: DbRecord): UploadedRow {
  return {
    row_number: num(row.row_number),
    project_name: text(row.project_name),
    normalized_project_name: text(row.normalized_project_name),
    client_name: text(row.client_name),
    transaction_type: text(row.transaction_type) as UploadedRow["transaction_type"],
    transaction_date: nullableText(row.transaction_date),
    amount: row.amount === null ? null : num(row.amount),
    status: text(row.status) as UploadedRow["status"],
    vendor_or_partner: text(row.vendor_or_partner),
    person_in_charge: text(row.person_in_charge),
    invoice_no: text(row.invoice_no),
    due_date: nullableText(row.due_date),
    memo: text(row.memo),
    transaction_id: nullableText(row.transaction_id) ?? undefined,
    raw_json: asRecord(row.raw_json) ?? {},
  };
}

function dbProjectToSummary(row: DbRecord): ProjectSummary {
  return {
    project_name: text(row.project_name),
    client_name: text(row.client_name),
    revenue_total: num(row.revenue_total),
    outsourcing_cost_total: num(row.outsourcing_cost_total),
    expense_total: num(row.expense_total),
    cost_total: num(row.cost_total),
    gross_profit: num(row.gross_profit),
    gross_profit_rate: row.gross_profit_rate === null ? null : num(row.gross_profit_rate),
    unbilled_amount: num(row.unbilled_amount),
    unpaid_cost_amount: num(row.unpaid_cost_amount),
    transaction_count: num(row.transaction_count),
    status: text(row.status) as ProjectSummary["status"],
  };
}

function dbAlertToAlert(row: DbRecord): Alert {
  return {
    project_name: nullableText(row.project_name),
    alert_type: text(row.alert_type),
    severity: text(row.severity) as Alert["severity"],
    message: text(row.message),
    amount: row.amount === null ? null : Number(row.amount),
  };
}

function dbSimilarToSimilarName(row: DbRecord): SimilarProjectName {
  return {
    project_name_a: text(row.project_name_a),
    project_name_b: text(row.project_name_b),
    similarity_score: num(row.similarity_score),
    message: text(row.message),
  };
}

function dbAiCommentToAiComment(row: DbRecord): AiComment {
  const outputJson = asRecord(row.output_json);
  return {
    overall_summary: text(row.overall_summary),
    key_risks: Array.isArray(outputJson?.key_risks) ? outputJson.key_risks as AiComment["key_risks"] : [],
    projects_to_review: Array.isArray(outputJson?.projects_to_review) ? outputJson.projects_to_review as AiComment["projects_to_review"] : [],
    recommended_actions: Array.isArray(outputJson?.recommended_actions) ? outputJson.recommended_actions as string[] : [],
    status: text(row.status) as AiComment["status"],
    error_message: nullableText(row.error_message) ?? undefined,
  };
}

function sanitizeFileName(fileName: string) {
  return fileName.replace(/[^\w.\-]+/g, "_");
}

function text(value: unknown) {
  return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
}

function nullableText(value: unknown) {
  return value === null || value === undefined ? null : text(value);
}

function num(value: unknown) {
  const numberValue = Number(value ?? 0);
  return Number.isFinite(numberValue) ? numberValue : 0;
}

function asRecord(value: unknown): DbRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as DbRecord) : null;
}
