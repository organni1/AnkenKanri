import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { PublicHeader } from "@/components/layout/public-header";
import { Card, CardContent } from "@/components/ui/card";

export default function SignupPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="mx-auto max-w-md px-5 py-16">
        <Card>
          <CardContent>
            <h1 className="text-2xl font-black">サインアップ</h1>
            <p className="mt-2 text-sm text-slate-600">登録後、会社・プロフィール・owner所属が自動作成されます。</p>
            <Suspense>
              <AuthForm mode="signup" />
            </Suspense>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
