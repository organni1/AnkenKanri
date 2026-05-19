import { getSystemHealth } from "@/lib/system/health";

export async function GET() {
  return Response.json(await getSystemHealth());
}
