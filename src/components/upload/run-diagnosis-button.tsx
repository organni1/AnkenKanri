"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function RunDiagnosisButton({ uploadId, disabled }: { uploadId: string; disabled: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function runDiagnosis() {
    setLoading(true);
    const response = await fetch("/api/diagnosis/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upload_id: uploadId }),
    });
    const data = await response.json();
    setLoading(false);
    if (data.diagnosis_run_id) {
      router.push(`/dashboard/diagnosis/${data.diagnosis_run_id}/free`);
      return;
    }
    alert(data.error ?? "診断の実行に失敗しました");
  }

  return (
    <Button className="h-12" disabled={disabled || loading} onClick={runDiagnosis}>
      {loading ? "診断中..." : "無料診断を実行"}
    </Button>
  );
}
