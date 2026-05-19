import { expect, test } from "@playwright/test";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

test("LP FAQ section is reachable from the header", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "FAQ" }).click();

  await expect(page).toHaveURL(/#faq$/);
  await expect(page.getByRole("heading", { name: "FAQ" })).toBeVisible();
  await expect(page.getByText("どのファイル形式に対応していますか？")).toBeVisible();
  await expect(page.getByText("AIが金額や粗利を計算しますか？")).toBeVisible();
});

test("MVP happy path from upload API to paid report fallback and Excel export", async ({ page, request }) => {
  const tempCsv = path.join(os.tmpdir(), `project-profit-${Date.now()}.csv`);
  await fs.writeFile(
    tempCsv,
    `\uFEFF${[
      "project_name,client_name,transaction_type,transaction_date,amount,status,vendor_or_partner,person_in_charge,invoice_no,due_date,memo,transaction_id",
      "A社LP制作,A社,売上,2026-05-01,300000,未請求,,山田,,2026-05-31,初回請求,T-001",
      "A社LP制作,A社,外注費,2026-05-10,120000,未払い,デザインB,山田,,2026-05-30,外注,T-002",
      "B社動画制作,B社,売上,2026-05-03,500000,入金済,,佐藤,INV-001,2026-05-31,,T-003",
      "B社動画制作,B社,外注費,2026-05-11,200000,支払済,編集C,佐藤,,2026-05-25,,T-004",
    ].join("\n")}`,
    "utf8",
  );

  await page.goto("/dashboard/upload");
  await expect(page.getByRole("heading", { name: "ファイルアップロード" })).toBeVisible();

  const upload = await request.post("/api/uploads", {
    multipart: {
      file: {
        name: "project_profit_template.csv",
        mimeType: "text/csv",
        buffer: await fs.readFile(tempCsv),
      },
      period: "2026-05",
      currency: "JPY",
      gross_margin_threshold: "0.2",
      delete_original_after_processing: "true",
    },
  });
  expect(upload.ok()).toBe(true);
  const uploadJson = await upload.json();

  const validation = await request.get(`/api/uploads/${uploadJson.upload_id}/validation`);
  expect(validation.ok()).toBe(true);
  expect((await validation.json()).can_run_diagnosis).toBe(true);

  const diagnosis = await request.post("/api/diagnosis/run", {
    data: { upload_id: uploadJson.upload_id },
  });
  expect(diagnosis.ok()).toBe(true);
  const diagnosisJson = await diagnosis.json();

  await page.goto(`/dashboard/diagnosis/${diagnosisJson.diagnosis_run_id}/free`);
  await expect(page.getByRole("heading", { name: "無料診断結果" })).toBeVisible();
  await expect(page.getByText("詳細はロックされています")).toBeVisible();

  await page.getByRole("button", { name: "¥1,980で詳細レポートを購入" }).click();
  await expect(page).toHaveURL(/\/dashboard\/reports\/.+/);
  await expect(page.getByRole("heading", { name: "詳細診断レポート" })).toBeVisible();
  await expect(page.getByText("案件別収支一覧")).toBeVisible();

  const paymentFallback = await request.post("/api/payments/create-checkout-session", {
    data: { diagnosis_run_id: diagnosisJson.diagnosis_run_id, product_type: "one_time_report" },
  });
  expect(paymentFallback.ok()).toBe(true);

  const exportResponse = await request.get(`/api/reports/${diagnosisJson.diagnosis_run_id}/export/excel`);
  if (!exportResponse.ok()) {
    throw new Error(`Excel export failed: ${exportResponse.status()} ${await exportResponse.text()}`);
  }
  expect(exportResponse.headers()["content-type"]).toContain("spreadsheetml");
  expect((await exportResponse.body()).length).toBeGreaterThan(1000);
});

test("template downloads respond successfully", async ({ request }) => {
  const csv = await request.get("/api/templates/download?type=csv");
  expect(csv.ok()).toBe(true);
  expect(await csv.text()).toContain("project_name");

  const xlsx = await request.get("/api/templates/download?type=xlsx");
  expect(xlsx.ok()).toBe(true);
  expect(xlsx.headers()["content-type"]).toContain("spreadsheetml");
});

test("system health reports safe configuration status", async ({ request }) => {
  const response = await request.get("/api/system/health");
  expect(response.ok()).toBe(true);
  const health = await response.json();
  expect(health).toHaveProperty("mode");
  expect(health.services).toHaveProperty("supabase_db");
  expect(health.services).toHaveProperty("stripe");
  expect(JSON.stringify(health)).not.toContain(process.env.SUPABASE_SERVICE_ROLE_KEY ?? "__not_set__");
  expect(JSON.stringify(health)).not.toContain(process.env.STRIPE_SECRET_KEY ?? "__not_set__");
  expect(JSON.stringify(health)).not.toContain(process.env.DEEPSEEK_API_KEY ?? "__not_set__");
});
