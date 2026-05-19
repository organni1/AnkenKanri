import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { appIcons } from "@/lib/icons";
import { getSupabaseAccountContext, isSupabaseDataMode } from "@/lib/supabase/data";

export default async function TemplatePage() {
  const Download = appIcons.download;
  const account = await getSupabaseAccountContext();
  return (
    <DashboardShell active="/dashboard/template" companyName={account?.company_name} userName={account?.user_name} fallbackMode={!isSupabaseDataMode()}>
      <h1 className="text-3xl font-black">テンプレートダウンロード</h1>
      <p className="mt-2 text-slate-600">標準テンプレートのみ対応します。自由形式Excelの自動マッピングは行いません。</p>
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <Card>
          <CardContent>
            <h2 className="text-xl font-black">Excelテンプレート</h2>
            <p className="mt-2 text-sm text-slate-600">シート名は transactions です。</p>
            <a href="/api/templates/download?type=xlsx" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-3 text-sm font-black text-white">
              <Download className="h-4 w-4" />
              project_profit_template.xlsx
            </a>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <h2 className="text-xl font-black">CSVテンプレート</h2>
            <p className="mt-2 text-sm text-slate-600">同じカラム構成でCSVをダウンロードできます。</p>
            <a href="/api/templates/download?type=csv" className="mt-6 inline-flex items-center gap-2 rounded-lg border border-teal-300 px-5 py-3 text-sm font-black text-teal-700">
              <Download className="h-4 w-4" />
              project_profit_template.csv
            </a>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
