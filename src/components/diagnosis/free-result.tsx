import { Card, CardContent } from "@/components/ui/card";
import type { DiagnosisResult } from "@/lib/types";
import { appIcons } from "@/lib/icons";
import { formatCurrency, formatPercent } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import { PurchaseButton } from "@/components/diagnosis/purchase-button";

export function FreeResult({ diagnosis }: { diagnosis: DiagnosisResult }) {
  const Lock = appIcons.lock;
  const kpis: [string, string, LucideIcon][] = [
    ["総売上", formatCurrency(diagnosis.summary.total_revenue), appIcons.money],
    ["総原価", formatCurrency(diagnosis.summary.total_cost), appIcons.excelExport],
    ["総粗利", formatCurrency(diagnosis.summary.gross_profit), appIcons.marginChart],
    ["粗利率", formatPercent(diagnosis.summary.gross_profit_rate), appIcons.diagnosis],
    ["案件数", `${diagnosis.summary.project_count}件`, appIcons.project],
  ];
  const issues: [string, string, LucideIcon, string][] = [
    ["赤字案件数", `${diagnosis.issue_counts.red_project_count}件`, appIcons.alert, "bg-red-50 text-red-700 border-red-100"],
    ["低粗利案件数", `${diagnosis.issue_counts.low_margin_project_count}件`, appIcons.warning, "bg-orange-50 text-orange-700 border-orange-100"],
    ["未請求候補数", `${diagnosis.issue_counts.unbilled_item_count}件`, appIcons.money, "bg-amber-50 text-amber-700 border-amber-100"],
    ["未払い候補数", `${diagnosis.issue_counts.unpaid_item_count}件`, appIcons.pricing, "bg-violet-50 text-violet-700 border-violet-100"],
    ["重複候補数", `${diagnosis.issue_counts.duplicate_candidate_count}件`, appIcons.table, "bg-slate-50 text-slate-700 border-slate-200"],
  ];
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-5">{kpis.map(([label, value, Icon]) => <Card key={String(label)}><CardContent><Icon className="h-8 w-8 rounded-full bg-teal-50 p-2 text-teal-700" /><p className="mt-4 text-sm font-bold text-slate-500">{label}</p><p className="mt-1 text-2xl font-black">{value}</p></CardContent></Card>)}</div>
      <div className="grid gap-4 md:grid-cols-5">{issues.map(([label, value, Icon, className]) => <Card key={String(label)} className={String(className)}><CardContent><Icon className="h-5 w-5" /><p className="mt-3 text-sm font-black">{label}</p><p className="mt-1 text-2xl font-black">{value}</p><p className="mt-2 text-xs font-bold text-blue-600">詳細を見る</p></CardContent></Card>)}</div>
      <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        <Card><CardContent><h2 className="font-black">案件別収支プレビュー（上位5件）</h2><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">案件名</th><th>売上</th><th>粗利</th><th>粗利率</th><th>ステータス</th></tr></thead><tbody className="divide-y divide-slate-100">{diagnosis.project_summaries.slice(0, 5).map((project, index) => <tr key={project.project_name}><td className="p-3 font-bold">{index < 2 ? "一部非表示" : project.project_name}</td><td>{formatCurrency(project.revenue_total)}</td><td>{formatCurrency(project.gross_profit)}</td><td>{formatPercent(project.gross_profit_rate)}</td><td>{project.status}</td></tr>)}</tbody></table></div></CardContent></Card>
        <Card><CardContent><h2 className="font-black">AIコメント（プレビュー）</h2><div className="mt-5 space-y-4 text-sm leading-7 text-slate-700"><p>赤字案件が{diagnosis.issue_counts.red_project_count}件あり、売上全体への影響確認が必要です。</p><p>未請求候補が{diagnosis.issue_counts.unbilled_item_count}件あります。請求漏れの確認をおすすめします。</p><p className="text-right font-bold text-blue-600">AIコメントをもっと見る</p></div></CardContent></Card>
      </div>
      <Card className="border-teal-300 bg-teal-50/70">
        <CardContent className="grid items-center gap-6 md:grid-cols-[auto_1fr_auto]">
          <Lock className="h-20 w-20 rounded-full bg-white p-5 text-teal-700" />
          <div><h2 className="text-2xl font-black">詳細はロックされています</h2><p className="mt-2 text-sm leading-6 text-slate-700">詳細レポートでは、具体的な案件名・明細・改善アクションを確認できます。</p></div>
          <PurchaseButton diagnosisRunId={diagnosis.diagnosis_run_id} />
        </CardContent>
      </Card>
    </div>
  );
}
