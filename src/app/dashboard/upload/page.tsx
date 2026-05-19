import { DashboardShell } from "@/components/layout/dashboard-shell";
import { UploadForm } from "@/components/upload/upload-form";
import { getSupabaseAccountContext, isSupabaseDataMode } from "@/lib/supabase/data";

export default async function UploadPage() {
  const account = await getSupabaseAccountContext();
  return (
    <DashboardShell active="/dashboard/upload" companyName={account?.company_name} userName={account?.user_name} fallbackMode={!isSupabaseDataMode()}>
      <h1 className="text-3xl font-black">ファイルアップロード</h1>
      <p className="mt-2 text-slate-600">Excel/CSVテンプレートをアップロードして、案件の収支をAIが診断します。</p>
      <div className="mt-8">
        <UploadForm />
      </div>
    </DashboardShell>
  );
}
