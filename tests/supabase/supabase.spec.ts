import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasSupabaseEnv = Boolean(supabaseUrl && anonKey && serviceRoleKey);

test.skip(!hasSupabaseEnv, "Supabase environment variables are not configured.");

test("Supabase signup trigger creates company data and RLS blocks other companies", async () => {
  const admin = createClient(supabaseUrl!, serviceRoleKey!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const userA = {
    email: `codex-a-${suffix}@example.com`,
    password: `Pass-${suffix}!`,
    name: "QA User A",
    company: `QA Company A ${suffix}`,
  };
  const userB = {
    email: `codex-b-${suffix}@example.com`,
    password: `Pass-${suffix}!`,
    name: "QA User B",
    company: `QA Company B ${suffix}`,
  };

  const createdUsers: string[] = [];
  try {
    for (const user of [userA, userB]) {
      const { data, error } = await admin.auth.admin.createUser({
        email: user.email,
        password: user.password,
        email_confirm: true,
        user_metadata: { name: user.name, company_name: user.company },
      });
      expect(error).toBeNull();
      expect(data.user?.id).toBeTruthy();
      createdUsers.push(data.user!.id);
    }

    const companyA = await waitForCompany(admin, createdUsers[0]);
    const companyB = await waitForCompany(admin, createdUsers[1]);
    expect(companyA.name).toBe(userA.company);
    expect(companyB.name).toBe(userB.company);
    expect(companyA.id).not.toBe(companyB.id);

    const clientA = createClient(supabaseUrl!, anonKey!);
    const { error: signInError } = await clientA.auth.signInWithPassword({ email: userA.email, password: userA.password });
    expect(signInError).toBeNull();

    const { data: ownCompany, error: ownCompanyError } = await clientA.from("companies").select("id, name").eq("id", companyA.id).single();
    expect(ownCompanyError).toBeNull();
    expect(ownCompany?.id).toBe(companyA.id);

    const { data: otherCompany, error: otherCompanyError } = await clientA.from("companies").select("id").eq("id", companyB.id).maybeSingle();
    expect(otherCompanyError).toBeNull();
    expect(otherCompany).toBeNull();
  } finally {
    await Promise.all(createdUsers.map((id) => admin.auth.admin.deleteUser(id)));
  }
});

async function waitForCompany(admin: ReturnType<typeof createClient>, userId: string) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const { data: membership } = await admin.from("company_users").select("company_id").eq("user_id", userId).maybeSingle();
    if (membership?.company_id) {
      const { data: company, error } = await admin.from("companies").select("id, name").eq("id", membership.company_id).single();
      expect(error).toBeNull();
      return company!;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Company membership was not created for user ${userId}`);
}
