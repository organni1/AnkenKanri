import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { PublicHeader } from "@/components/layout/public-header";
import { Card, CardContent } from "@/components/ui/card";

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="mx-auto max-w-md px-5 py-16">
        <Card>
          <CardContent>
            <h1 className="text-2xl font-black">ログイン</h1>
            <Suspense>
              <AuthForm mode="login" />
            </Suspense>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
