import { DashboardShell } from "@/components/layout/dashboard-shell";
import { PaidReport } from "@/components/reports/paid-report";
import { ensureSampleDiagnosis } from "@/lib/store";

export default function SamplePage() {
  const diagnosis = ensureSampleDiagnosis();
  return (
    <DashboardShell active="/dashboard/reports/sample-diagnosis">
      <h1 className="text-3xl font-black">サンプル診断画面</h1>
      <p className="mt-2 text-slate-600">サンプルデータで、詳細診断レポートの見え方を確認できます。</p>
      <div className="mt-8"><PaidReport diagnosis={diagnosis} /></div>
    </DashboardShell>
  );
}
