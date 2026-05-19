"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function AuthForm({ mode }: { mode: "signup" | "login" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [companyName, setCompanyName] = useState("株式会社サンプル");
  const [name, setName] = useState("山田 太郎");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true);
    setMessage("");
    const supabase = createClient();
    if (!supabase) {
      router.push("/dashboard");
      return;
    }

    const result =
      mode === "signup"
        ? await supabase.auth.signUp({
            email,
            password,
            options: { data: { company_name: companyName, name } },
          })
        : await supabase.auth.signInWithPassword({ email, password });

    setLoading(false);
    if (result.error) {
      setMessage(result.error.message);
      return;
    }

    const next = searchParams.get("next");
    router.push(next?.startsWith("/dashboard") ? next : "/dashboard");
    router.refresh();
  }

  return (
    <div className="mt-6 space-y-4">
      {mode === "signup" && (
        <>
          <input className="h-11 w-full rounded-lg border border-slate-200 px-3" placeholder="会社名" value={companyName} onChange={(event) => setCompanyName(event.target.value)} />
          <input className="h-11 w-full rounded-lg border border-slate-200 px-3" placeholder="お名前" value={name} onChange={(event) => setName(event.target.value)} />
        </>
      )}
      <input className="h-11 w-full rounded-lg border border-slate-200 px-3" placeholder="メールアドレス" value={email} onChange={(event) => setEmail(event.target.value)} />
      <input className="h-11 w-full rounded-lg border border-slate-200 px-3" placeholder="パスワード" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
      {message && <p className="rounded-lg bg-red-50 p-3 text-sm font-bold text-red-700">{message}</p>}
      <Button className="w-full" onClick={submit} disabled={loading}>
        {loading ? "処理中..." : mode === "signup" ? "登録してダッシュボードへ" : "ログイン"}
      </Button>
    </div>
  );
}
