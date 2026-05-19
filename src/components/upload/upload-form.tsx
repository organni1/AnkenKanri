"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { appIcons } from "@/lib/icons";

type Issue = { row_number: number; issue_type: string; issue_code: string; field_name: string; message: string };

export function UploadForm() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [period, setPeriod] = useState("2026-05");
  const [threshold, setThreshold] = useState(20);
  const [deleteOriginal, setDeleteOriginal] = useState(true);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [summary, setSummary] = useState({ total_rows: 0, valid_rows: 0, error_count: 0, warning_count: 0 });
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const Cloud = appIcons.cloudUpload;
  const FileIcon = appIcons.file;
  const canRun = uploadId && summary.error_count === 0;

  const previewRows = useMemo(
    () => [
      ["新規システム開発", "株式会社サンプル", "売上", "15,000,000", "INV-2026-001"],
      ["Webサイト構築", "サンプル株式会社", "外注費", "1,450,000", "-"],
    ],
    [],
  );

  async function upload() {
    if (!file) return;
    setLoading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("period", period);
    formData.append("currency", "JPY");
    formData.append("gross_margin_threshold", String(threshold / 100));
    formData.append("delete_original_after_processing", String(deleteOriginal));
    const response = await fetch("/api/uploads", { method: "POST", body: formData });
    const data = await response.json();
    if (data.upload_id) {
      setUploadId(data.upload_id);
      const validation = await fetch(`/api/uploads/${data.upload_id}/validation`).then((res) => res.json());
      setSummary(validation.summary);
      setIssues(validation.issues);
      router.push(`/dashboard/uploads/${data.upload_id}/validation`);
    } else {
      alert(data.error ?? "アップロードに失敗しました");
    }
    setLoading(false);
  }

  async function runDiagnosis() {
    if (!uploadId) return;
    const response = await fetch("/api/diagnosis/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upload_id: uploadId }),
    });
    const data = await response.json();
    if (data.diagnosis_run_id) {
      router.push(`/dashboard/diagnosis/${data.diagnosis_run_id}/free`);
    } else {
      alert(data.error ?? "診断の実行に失敗しました");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        <Card>
          <CardContent>
            <label className="flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-center hover:bg-teal-50">
              <Cloud className="h-12 w-12 rounded-full bg-teal-500 p-2 text-white" />
              <span className="mt-5 font-black">ここにファイルをドラッグ&ドロップ</span>
              <span className="mt-2 text-sm text-slate-500">または</span>
              <span className="mt-4 rounded-lg border border-teal-300 bg-white px-8 py-3 text-sm font-black text-teal-700">ファイルを選択</span>
              <span className="mt-4 text-xs text-slate-500">.xlsx / .csv　最大1,000行　10MBまで</span>
              <input className="sr-only" type="file" accept=".xlsx,.csv" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            </label>
            {file && (
              <div className="mt-0 flex items-center justify-between border-t border-slate-200 p-4">
                <span className="flex items-center gap-3 text-sm font-bold">
                  <FileIcon className="h-5 w-5 text-teal-700" />
                  {file.name}
                </span>
                <span className="text-xs text-slate-500">{file.size.toLocaleString()} bytes</span>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <h2 className="text-lg font-black">診断設定</h2>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <label className="text-sm font-bold">
                診断対象月
                <input className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" value={period} onChange={(event) => setPeriod(event.target.value)} />
              </label>
              <label className="text-sm font-bold">
                通貨
                <select className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3">
                  <option>JPY（日本円）</option>
                </select>
              </label>
              <label className="text-sm font-bold">
                低粗利基準
                <input type="number" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" value={threshold} onChange={(event) => setThreshold(Number(event.target.value))} />
              </label>
            </div>
            <button className="mt-8 flex w-full items-center justify-between border-t border-slate-100 pt-6 text-left" type="button" onClick={() => setDeleteOriginal((value) => !value)}>
              <span className="text-sm font-bold">元ファイルを処理後に削除</span>
              <span className={`h-7 w-12 rounded-full p-1 ${deleteOriginal ? "bg-teal-600" : "bg-slate-300"}`}>
                <span className={`block h-5 w-5 rounded-full bg-white transition ${deleteOriginal ? "translate-x-5" : ""}`} />
              </span>
            </button>
            <Button className="mt-8 w-full" onClick={upload} disabled={!file || loading}>
              {loading ? "検証中..." : "アップロードして検証"}
            </Button>
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        {[
          ["総行数", summary.total_rows],
          ["正常行数", summary.valid_rows],
          ["エラー数", summary.error_count],
          ["警告数", summary.warning_count],
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <CardContent>
              <p className="text-sm font-bold text-slate-500">{label}</p>
              <p className="mt-2 text-3xl font-black">
                {value}
                <span className="text-base"> 行</span>
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Card>
          <CardContent>
            <h2 className="font-black">検証結果（エラー・警告）</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="p-3">行番号</th>
                    <th>区分</th>
                    <th>コード</th>
                    <th>対象項目</th>
                    <th>メッセージ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {issues.slice(0, 6).map((issue, index) => (
                    <tr key={`${issue.issue_code}-${index}`}>
                      <td className="p-3">{issue.row_number}</td>
                      <td>{issue.issue_type}</td>
                      <td>{issue.issue_code}</td>
                      <td>{issue.field_name}</td>
                      <td>{issue.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <h2 className="font-black">アップロードデータのプレビュー</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="p-3">案件名</th>
                    <th>顧客名</th>
                    <th>種別</th>
                    <th>金額</th>
                    <th>請求書</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((row) => (
                    <tr key={row[0]}>
                      {row.map((cell) => (
                        <td className="p-3" key={cell}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <a href="/api/templates/download?type=xlsx" className="inline-flex h-14 items-center justify-center rounded-lg border border-teal-300 bg-white text-sm font-black text-teal-700">
          テンプレートをダウンロード
        </a>
        <Button className="h-14" disabled={!canRun} onClick={runDiagnosis}>
          無料診断を実行
        </Button>
      </div>
    </div>
  );
}
