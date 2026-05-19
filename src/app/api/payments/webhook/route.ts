import { headers } from "next/headers";
import { getStripe } from "@/lib/stripe/client";
import { markDiagnosisPaid } from "@/lib/store";
import { isSupabaseDataMode, markSupabaseDiagnosisPaid, markSupabasePaymentSucceededBySession } from "@/lib/supabase/data";

export async function POST(request: Request) {
  const stripe = getStripe();
  const rawBody = await request.text();
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    const body = JSON.parse(rawBody || "{}");
    if (body.diagnosis_run_id) {
      const dbDiagnosis = await markSupabaseDiagnosisPaid(body.diagnosis_run_id);
      if (!dbDiagnosis && !isSupabaseDataMode()) markDiagnosisPaid(body.diagnosis_run_id);
    }
    if (body.stripe_checkout_session_id) await markSupabasePaymentSucceededBySession(body.stripe_checkout_session_id, body.stripe_payment_intent_id);
    return Response.json({ received: true, mode: "dev" });
  }

  const signature = (await headers()).get("stripe-signature");
  if (!signature) return Response.json({ error: "missing signature" }, { status: 400 });
  const event = stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const diagnosisId = session.metadata?.diagnosis_run_id;
    await markSupabasePaymentSucceededBySession(session.id, typeof session.payment_intent === "string" ? session.payment_intent : null);
    if (diagnosisId && !isSupabaseDataMode()) markDiagnosisPaid(diagnosisId);
  }
  return Response.json({ received: true });
}
