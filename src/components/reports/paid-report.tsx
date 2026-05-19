import { Card, CardContent } from "@/components/ui/card";
import type { DiagnosisResult } from "@/lib/types";
import { appIcons } from "@/lib/icons";
import { formatCurrency, formatPercent } from "@/lib/utils";

export function PaidReport({ diagnosis }: { diagnosis: DiagnosisResult }) {
  const Bot = appIcons.ai;
  const Download = appIcons.download;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4 xl:grid-cols-7">
        {[["総売上", diagnosis.summary.total_revenue], ["総原価", diagnosis.summary.total_cost], ["総粗利", diagnosis.summary.gross_profit], ["粗利率", formatPercent(diagnosis.summary.gross_profit_rate)], ["赤字案件数", `${diagnosis.issue_counts.red_project_count}件`], ["未請求額", diagnosis.unbilled_items.reduce((t, r) => t + (r.amount ?? 0), 0)], ["未払い額", diagnosis.unpaid_items.reduce((t, r) => t + (r.amount ?? 0), 0)]].map(([label, value]) => <Card key={String(label)}><CardContent><p className="text-sm font-bold text-slate-500">{label}</p><p className="mt-2 text-2xl font-black">{typeof value === "number" ? formatCurrency(value) : value}</p></CardContent></Card>)}
      </div>
      <Card className="border-teal-300 bg-teal-50/50"><CardContent><div className="flex items-center gap-2 font-black text-teal-800"><Bot className="h-5 w-5" />DeepSeek AIコメント</div><p className="mt-4 text-sm leading-7 text-slate-700">{diagnosis.ai_comment?.overall_summary ?? "AIコメントは未生成です。数値レポートは利用できます。"}</p><div className="mt-4 grid gap-3 md:grid-cols-3">{(diagnosis.ai_comment?.recommended_actions ?? ["赤字案件を確認する", "未請求を確認する", "低粗利案件の見積を見直す"]).map((action) => <div key={action} className="rounded-lg bg-white p-3 text-sm font-bold text-slate-700">{action}</div>)}</div></CardContent></Card>
      <div className="grid gap-6 xl:grid-cols-[1fr_240px]">
        <Card><CardContent><h2 className="font-black">案件別収支一覧</h2><Table headers={["案件名", "顧客名", "売上", "総原価", "粗利", "粗利率", "未請求額", "未払い額", "ステータス"]} rows={diagnosis.project_summaries.map((p) => [p.project_name, p.client_name, formatCurrency(p.revenue_total), formatCurrency(p.cost_total), formatCurrency(p.gross_profit), formatPercent(p.gross_profit_rate), formatCurrency(p.unbilled_amount), formatCurrency(p.unpaid_cost_amount), p.status])} /></CardContent></Card>
        <Card><CardContent><h2 className="font-black">エクスポート</h2><a href={`/api/reports/${diagnosis.diagnosis_run_id}/export/excel`} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-teal-300 px-4 py-3 text-sm font-black text-teal-700"><Download className="h-4 w-4" />Excelレポート</a><a href={`/api/reports/${diagnosis.diagnosis_run_id}/export/excel`} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm font-black text-slate-700"><Download className="h-4 w-4" />CSVをダウンロード</a></CardContent></Card>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card><CardContent><h2 className="font-black text-red-700">赤字案件一覧</h2><Table headers={["案件名", "粗利", "粗利率"]} rows={diagnosis.project_summaries.filter((p) => p.gross_profit < 0).map((p) => [p.project_name, formatCurrency(p.gross_profit), formatPercent(p.gross_profit_rate)])} /></CardContent></Card>
        <Card><CardContent><h2 className="font-black text-orange-700">低粗利案件一覧</h2><Table headers={["案件名", "粗利", "粗利率"]} rows={diagnosis.project_summaries.filter((p) => p.gross_profit_rate !== null && p.gross_profit_rate < diagnosis.gross_margin_threshold).map((p) => [p.project_name, formatCurrency(p.gross_profit), formatPercent(p.gross_profit_rate)])} /></CardContent></Card>
        <Card><CardContent><h2 className="font-black text-teal-700">未請求一覧</h2><Table headers={["行", "案件名", "顧客名", "金額", "期限"]} rows={diagnosis.unbilled_items.map((r) => [r.row_number, r.project_name, r.client_name, formatCurrency(r.amount ?? 0), r.due_date ?? "-"])} /></CardContent></Card>
        <Card><CardContent><h2 className="font-black text-violet-700">未払い一覧</h2><Table headers={["行", "案件名", "取引先", "金額", "期限"]} rows={diagnosis.unpaid_items.map((r) => [r.row_number, r.project_name, r.vendor_or_partner, formatCurrency(r.amount ?? 0), r.due_date ?? "-"])} /></CardContent></Card>
        <Card><CardContent><h2 className="font-black">重複候補</h2><Table headers={["コード", "案件名", "メッセージ"]} rows={diagnosis.alerts.filter((a) => a.alert_type === "ALT-07").map((a) => [a.alert_type, a.project_name ?? "-", a.message])} /></CardContent></Card>
        <Card><CardContent><h2 className="font-black">案件名ゆれ候補</h2><Table headers={["案件名A", "案件名B", "類似度"]} rows={diagnosis.similar_project_names.map((s) => [s.project_name_a, s.project_name_b, s.similarity_score])} /></CardContent></Card>
      </div>
    </div>
  );
}

function Table({ headers, rows }: { headers: string[]; rows: (string | number | null)[][] }) {
  return <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr>{headers.map((h) => <th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{rows.length ? rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td className="p-3" key={cellIndex}>{cell}</td>)}</tr>) : <tr><td className="p-3 text-slate-500" colSpan={headers.length}>該当データはありません</td></tr>}</tbody></table></div>;
}
