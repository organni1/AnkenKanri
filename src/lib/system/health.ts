import { getStripe } from "@/lib/stripe/client";
import { createAdminClient, hasSupabaseEnv } from "@/lib/supabase/admin";

export type HealthStatus = "configured" | "missing" | "unreachable";

export type SystemHealth = {
  generated_at: string;
  mode: "fallback" | "supabase";
  services: {
    supabase_auth: { status: HealthStatus; detail: string };
    supabase_db: { status: HealthStatus; detail: string };
    supabase_storage: { status: HealthStatus; detail: string };
    stripe: { status: HealthStatus; detail: string };
    stripe_webhook: { status: HealthStatus; detail: string };
    deepseek: { status: HealthStatus; detail: string };
  };
};

export async function getSystemHealth(): Promise<SystemHealth> {
  const supabaseConfigured = hasSupabaseEnv();
  const admin = createAdminClient();
  const services: SystemHealth["services"] = {
    supabase_auth: supabaseConfigured
      ? { status: "configured", detail: admin ? "Supabase URL, anon key, and service role are configured." : "Supabase URL and anon key are configured. Service role key is missing." }
      : { status: "missing", detail: "Supabase URL or anon key is missing. Local fallback mode is active." },
    supabase_db: supabaseConfigured ? { status: "configured", detail: "Supabase environment variables are configured." } : { status: "missing", detail: "Database checks are skipped in fallback mode." },
    supabase_storage: supabaseConfigured ? { status: "configured", detail: "Storage checks require the project-uploads bucket." } : { status: "missing", detail: "Storage checks are skipped in fallback mode." },
    stripe: getStripe() ? { status: "configured", detail: "Stripe secret key is configured." } : { status: "missing", detail: "Stripe secret key is missing. Dev payment fallback is active." },
    stripe_webhook: process.env.STRIPE_WEBHOOK_SECRET
      ? { status: "configured", detail: "Stripe webhook secret is configured." }
      : { status: "missing", detail: "Stripe webhook secret is missing. Signed webhook verification is disabled." },
    deepseek: process.env.DEEPSEEK_API_KEY
      ? { status: "configured", detail: `DeepSeek API key is configured. Model: ${process.env.DEEPSEEK_MODEL || "deepseek-chat"}.` }
      : { status: "missing", detail: "DeepSeek API key is missing. AI comments will use the failure-safe fallback." },
  };

  if (admin) {
    const [{ error: dbError }, { error: storageError }] = await Promise.all([
      admin.from("companies").select("id", { count: "exact", head: true }),
      admin.storage.getBucket("project-uploads"),
    ]);
    services.supabase_db = dbError
      ? { status: "unreachable", detail: "Could not query Supabase database with the configured service role." }
      : { status: "configured", detail: "Supabase database is reachable." };
    services.supabase_storage = storageError
      ? { status: "unreachable", detail: "project-uploads bucket is missing or unreachable." }
      : { status: "configured", detail: "project-uploads bucket is reachable." };
  }

  return {
    generated_at: new Date().toISOString(),
    mode: supabaseConfigured ? "supabase" : "fallback",
    services,
  };
}
