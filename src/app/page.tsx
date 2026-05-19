import type { LucideIcon } from "lucide-react";
import { PublicHeader } from "@/components/layout/public-header";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { appIcons } from "@/lib/icons";
import { formatCurrency } from "@/lib/utils";

const kpis: [string, number | string, LucideIcon][] = [
  ["総売上", 48760000, appIcons.money],
  ["総原価", 32540000, appIcons.excelExport],
  ["総粗利", 16220000, appIcons.marginChart],
  ["粗利率", "33.3%", appIcons.diagnosis],
];

const features: [string, string, LucideIcon][] = [
  ["案件別収支", "案件ごとの売上・原価・粗利・粗利率を自動集計します。", appIcons.table],
  ["赤字案件チェック", "赤字や低粗利の案件を固定基準で検出します。", appIcons.alert],
  ["未請求・未払い確認", "請求漏れと支払漏れの候補を抽出します。", appIcons.money],
  ["Excelレポート出力", "社内共有に使える詳細レポートをExcelで出力します。", appIcons.excelExport],
];

const faqItems = [
  {
    question: "どのファイル形式に対応していますか？",
    answer: "v1.0では標準テンプレート形式の .xlsx と .csv に対応しています。Excelの場合、シート名は transactions のみ対応します。",
  },
  {
    question: "なぜ標準テンプレートだけ対応なのですか？",
    answer: "毎月同じ基準で安定して診断するためです。自由形式Excelの自動マッピングは誤判定やサポート負荷が高いため、v1.0では対象外です。",
  },
  {
    question: "AIが金額や粗利を計算しますか？",
    answer: "いいえ。売上・原価・粗利・粗利率・赤字判定・未請求判定はすべてアプリ側のコードで計算します。DeepSeekは経営者向けコメント生成のみに使います。",
  },
  {
    question: "アップロードしたデータは保存されますか？",
    answer: "診断履歴のために必要最小限のデータを保存する設計です。アップロード画面では、元ファイルを処理後に削除する設定も選べます。",
  },
  {
    question: "無料診断と有料レポートの違いは何ですか？",
    answer: "無料診断ではKPI、課題件数、上位プレビューのみ表示します。有料レポートでは具体的な案件名、明細、AIコメント、Excel出力を確認できます。",
  },
  {
    question: "Stripe決済後に何が見られますか？",
    answer: "決済完了後、詳細診断レポート、未請求・未払い・赤字案件一覧、DeepSeekコメント、Excelレポート出力が解放されます。",
  },
];

export default function Home() {
  const Arrow = appIcons.arrowRight;
  const Help = appIcons.faq;
  return (
    <div className="min-h-screen bg-white text-slate-950">
      <PublicHeader />
      <main>
        <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-white via-teal-50/50 to-sky-50">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <h1 className="text-4xl font-black leading-tight tracking-normal text-slate-950 md:text-6xl">
                案件<span className="text-teal-600">利益</span>、<br />
                ちゃんと見えていますか？
              </h1>
              <p className="mt-6 max-w-2xl text-lg font-medium leading-8 text-slate-700">
                Excel/CSVをアップロードするだけで、赤字案件・低粗利・未請求・未払いを固定ロジックで自動チェックします。
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <ButtonLink href="/dashboard/upload" className="h-14 px-8 text-base">
                  無料で診断してみる <Arrow className="h-5 w-5" />
                </ButtonLink>
                <ButtonLink href="/sample" variant="outline" className="h-14 px-8 text-base">
                  サンプル診断を見る
                </ButtonLink>
              </div>
              <div className="mt-7 flex flex-wrap gap-6 text-sm font-bold text-slate-600">
                <span>登録不要・すぐに診断</span>
                <span>Excel/CSV対応</span>
                <span>AIはコメント生成のみ</span>
              </div>
            </div>
            <Card className="bg-white/95 p-3 shadow-xl shadow-slate-900/10">
              <CardContent>
                <div className="flex items-center justify-between">
                  <h2 className="font-black">ダッシュボード</h2>
                  <span className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">新しいファイルをアップロード</span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {kpis.map(([label, value, Icon]) => (
                    <div key={String(label)} className="rounded-lg border border-slate-200 p-4">
                      <Icon className="h-5 w-5 text-teal-600" />
                      <p className="mt-3 text-xs font-bold text-slate-500">{label}</p>
                      <p className="mt-1 text-xl font-black">{typeof value === "number" ? formatCurrency(value) : value}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {[
                    ["赤字案件", "5件", "¥2,350,000", "border-red-100 bg-red-50 text-red-700"],
                    ["未請求", "8件", "¥3,860,000", "border-orange-100 bg-orange-50 text-orange-700"],
                    ["未払い", "6件", "¥2,180,000", "border-violet-100 bg-violet-50 text-violet-700"],
                  ].map(([label, count, amount, className]) => (
                    <div key={label} className={`rounded-lg border p-4 ${className}`}>
                      <p className="text-sm font-black">{label}</p>
                      <p className="mt-2 text-2xl font-black">{count}</p>
                      <p className="text-xs font-bold">{amount}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500">
                      <tr>
                        <th className="p-3">案件名</th>
                        <th>売上</th>
                        <th>粗利</th>
                        <th>粗利率</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {["Webサイトリニューアル", "キャンペーンLP制作"].map((name, index) => (
                        <tr key={name}>
                          <td className="p-3 font-bold">{name}</td>
                          <td>¥{index ? "800,000" : "1,200,000"}</td>
                          <td className={index ? "text-orange-600" : "text-red-600"}>{index ? "¥40,000" : "-¥120,000"}</td>
                          <td>{index ? "5.0%" : "-10.0%"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-7xl px-5 py-12">
          <h2 className="text-center text-2xl font-black">案件収支AIチェッカーの主な機能</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-4">
            {features.map(([title, body, Icon]) => (
              <Card key={String(title)}>
                <CardContent>
                  <Icon className="h-9 w-9 rounded-full bg-teal-50 p-2 text-teal-700" />
                  <h3 className="mt-4 font-black">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-12">
          <Card className="bg-teal-50/70">
            <CardContent className="grid gap-6 md:grid-cols-3">
              {["プロンプト不要", "毎月同じ基準", "Excelで出力"].map((title) => (
                <div key={title}>
                  <h3 className="font-black text-teal-700">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-700">アップロードするだけで、固定ロジックによる安定した診断を実行します。</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        <section id="pricing" className="mx-auto max-w-5xl px-5 pb-12">
          <h2 className="text-center text-2xl font-black">料金プラン</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {[
              ["Free", "¥0", "1回の診断とプレビュー確認"],
              ["One-time Report", "¥1,980 /回", "詳細レポートとExcel出力"],
              ["Monthly", "¥9,800 /月", "将来提供予定の月次プラン"],
            ].map(([name, price, body]) => (
              <Card key={name} className={name === "One-time Report" ? "border-teal-400" : ""}>
                <CardContent>
                  <h3 className="text-xl font-black">{name}</h3>
                  <p className="mt-2 text-3xl font-black">{price}</p>
                  <p className="mt-3 text-sm text-slate-600">{body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 border-y border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-6xl px-5 py-14">
            <div className="flex items-center justify-center gap-3">
              <Help className="h-7 w-7 text-teal-700" />
              <h2 className="text-center text-2xl font-black">FAQ</h2>
            </div>
            <p className="mx-auto mt-3 max-w-2xl text-center text-sm leading-6 text-slate-600">
              MVPで迷いやすい対応範囲、AI利用、決済後の表示内容をまとめています。
            </p>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {faqItems.map((item) => (
                <Card key={item.question}>
                  <CardContent>
                    <h3 className="font-black text-slate-900">{item.question}</h3>
                    <p className="mt-3 text-sm leading-7 text-slate-600">{item.answer}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="bg-white px-5 py-8 text-center text-sm text-slate-500">
        © 2026 案件収支AIチェッカー
      </footer>
    </div>
  );
}
