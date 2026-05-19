export type TransactionType = "revenue" | "outsourcing_cost" | "expense";
export type TransactionStatus =
  | "unbilled"
  | "billed"
  | "paid_by_client"
  | "unpaid"
  | "paid_to_vendor";

export type UploadedRow = {
  row_number: number;
  project_name: string;
  normalized_project_name: string;
  client_name: string;
  transaction_type: TransactionType | "";
  transaction_date: string | null;
  amount: number | null;
  status: TransactionStatus | "";
  vendor_or_partner: string;
  person_in_charge: string;
  invoice_no: string;
  due_date: string | null;
  memo: string;
  transaction_id?: string;
  raw_json: Record<string, unknown>;
};

export type ValidationIssue = {
  row_number: number;
  issue_type: "error" | "warning" | "info";
  issue_code: string;
  field_name: string;
  message: string;
  raw_value?: string | null;
};

export type ProjectSummary = {
  project_name: string;
  client_name: string;
  revenue_total: number;
  outsourcing_cost_total: number;
  expense_total: number;
  cost_total: number;
  gross_profit: number;
  gross_profit_rate: number | null;
  unbilled_amount: number;
  unpaid_cost_amount: number;
  transaction_count: number;
  status: "ok" | "low_margin" | "red";
};

export type Alert = {
  project_name: string | null;
  alert_type: string;
  severity: "high" | "medium" | "low" | "info";
  message: string;
  amount?: number | null;
};

export type SimilarProjectName = {
  project_name_a: string;
  project_name_b: string;
  similarity_score: number;
  message: string;
};

export type DiagnosisResult = {
  diagnosis_run_id: string;
  upload_id: string;
  company_id: string;
  user_id: string;
  period: string;
  currency: string;
  gross_margin_threshold: number;
  is_paid: boolean;
  created_at: string;
  completed_at: string;
  summary: {
    total_revenue: number;
    total_outsourcing_cost: number;
    total_expense: number;
    total_cost: number;
    gross_profit: number;
    gross_profit_rate: number | null;
    project_count: number;
    transaction_count: number;
    alert_count: number;
    validation_issue_count: number;
  };
  issue_counts: {
    red_project_count: number;
    low_margin_project_count: number;
    unbilled_item_count: number;
    unpaid_item_count: number;
    duplicate_candidate_count: number;
    similar_project_name_count: number;
  };
  project_summaries: ProjectSummary[];
  alerts: Alert[];
  unbilled_items: UploadedRow[];
  unpaid_items: UploadedRow[];
  validation_issues: ValidationIssue[];
  similar_project_names: SimilarProjectName[];
  raw_rows: UploadedRow[];
  ai_comment?: AiComment | null;
};

export type AiComment = {
  overall_summary: string;
  key_risks: { title: string; description: string; severity: "high" | "medium" | "low" | "info" }[];
  projects_to_review: { project_name: string; reason: string; recommended_action: string }[];
  recommended_actions: string[];
  status?: "generated" | "failed";
  error_message?: string;
};

export type UploadRecord = {
  upload_id: string;
  company_id: string;
  user_id: string;
  file_name: string;
  file_type: "xlsx" | "csv";
  row_count: number;
  period: string;
  currency: string;
  gross_margin_threshold: number;
  delete_original_after_processing: boolean;
  status: "uploaded" | "parsed" | "failed";
  created_at: string;
  rows: UploadedRow[];
  validation_issues: ValidationIssue[];
};
