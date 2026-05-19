"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function PurchaseButton({ diagnosisRunId }: { diagnosisRunId: string }) {
  const [loading, setLoading] = useState(false);

  async function purchase() {
    setLoading(true);
    const response = await fetch("/api/payments/create-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ diagnosis_run_id: diagnosisRunId, product_type: "one_time_report" }),
    });
    const data = await response.json();
    if (data.checkout_url) {
      window.location.href = data.checkout_url;
      return;
    }
    setLoading(false);
  }

  return (
    <Button className="h-14 px-8 text-base" onClick={purchase} disabled={loading}>
      {loading ? "決済画面を作成中..." : "¥1,980で詳細レポートを購入"}
    </Button>
  );
}
