import { templateCsv, templateWorkbookBuffer } from "@/lib/excel/parser";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const type = url.searchParams.get("type") === "csv" ? "csv" : "xlsx";

  if (type === "csv") {
    return new Response(`\uFEFF${templateCsv()}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="project_profit_template.csv"',
      },
    });
  }

  const buffer = templateWorkbookBuffer();
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="project_profit_template.xlsx"',
    },
  });
}
