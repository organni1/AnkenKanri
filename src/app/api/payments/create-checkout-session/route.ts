import { getStripe } from "@/lib/stripe/client";
import { loadStore, markDiagnosisPaid } from "@/lib/store";
import {
  createSupabasePaymentPending,
  getSupabaseDiagnosis,
  isSupabaseDataMode,
  markSupabaseDiagnosisPaid,
} from "@/lib/supabase/data";

export async function POST(request: Request) {
  loadStore();
  const body = await request.json();
  const diagnosisRunId = String(body.diagnosis_run_id);
  const stripe = getStripe();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (!stripe) {
    const dbDiagnosis = await markSupabaseDiagnosisPaid(diagnosisRunId);
    const fallbackDiagnosis = dbDiagnosis ? null : !isSupabaseDataMode() ? markDiagnosisPaid(diagnosisRunId) : null;
    if (!dbDiagnosis && !fallbackDiagnosis) {
      return Response.json({ error: "diagnosis not found" }, { status: 404 });
    }

    return Response.json({ checkout_url: `${appUrl}/dashboard/reports/${diagnosisRunId}?dev_paid=1` });
  }

  if (isSupabaseDataMode()) {
    const diagnosis = await getSupabaseDiagnosis(diagnosisRunId);
    if (!diagnosis) return Response.json({ error: "diagnosis not found" }, { status: 404 });
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "jpy",
          product_data: { name: "案件収支 詳細診断レポート" },
          unit_amount: 1980,
        },
        quantity: 1,
      },
    ],
    success_url: `${appUrl}/dashboard/reports/${diagnosisRunId}`,
    cancel_url: `${appUrl}/dashboard/diagnosis/${diagnosisRunId}/free`,
    metadata: { diagnosis_run_id: diagnosisRunId, product_type: "one_time_report" },
  });
  await createSupabasePaymentPending(diagnosisRunId, session.id);

  return Response.json({ checkout_url: session.url });
}
