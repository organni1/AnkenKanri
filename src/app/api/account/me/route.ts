import { getSupabaseAccountContext, isSupabaseDataMode } from "@/lib/supabase/data";

export async function GET() {
  const account = await getSupabaseAccountContext();
  if (account) return Response.json(account);
  if (isSupabaseDataMode()) return Response.json({ error: "認証または会社情報を確認できません" }, { status: 401 });

  return Response.json({
    user_id: "demo-user",
    user_name: "山田 太郎",
    user_email: "demo@example.com",
    company_id: "demo-company",
    company_name: "株式会社サンプル",
    industry: "creative_services",
    default_currency: "JPY",
    gross_margin_threshold: 0.2,
    role: "owner",
  });
}
