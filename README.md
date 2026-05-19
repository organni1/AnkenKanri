# 案件収支AIチェッカー

小規模制作会社・広告会社・イベント会社・コンサル会社向けに、標準テンプレート形式のExcel/CSVをアップロードして案件別の売上・原価・粗利・粗利率を固定ロジックで診断するWebアプリです。

AIは自由分析には使わず、DeepSeekは有料詳細レポートの経営者向けコメント生成だけに使います。数値計算、赤字判定、低粗利判定、未請求/未払い判定、Excel出力はアプリ側のコードで行います。

## セットアップ

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

ローカルではSupabase/Stripe/DeepSeekのキーが未設定でもfallbackモードでMVP導線を確認できます。

## 環境変数

| 変数 | 用途 | fallbackで必須 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase URL | いいえ |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key | いいえ |
| `SUPABASE_SERVICE_ROLE_KEY` | DB/Storage/Webhook用の管理キー | いいえ |
| `STRIPE_SECRET_KEY` | Stripe Checkout作成 | いいえ |
| `STRIPE_WEBHOOK_SECRET` | Stripe署名検証 | いいえ |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | 将来のクライアント決済UI用 | いいえ |
| `DEEPSEEK_API_KEY` | DeepSeekコメント生成 | いいえ |
| `DEEPSEEK_MODEL` | DeepSeekモデル名 | いいえ |
| `NEXT_PUBLIC_APP_URL` | Checkout戻り先URL | はい |

Supabase環境変数が設定されている場合は本番接続モードとして扱い、`.mvp-store.json` fallbackには落ちません。

## Supabase

1. Supabaseプロジェクトを作成します。
2. `supabase/migrations/001_initial_schema.sql` を適用します。
3. `project-uploads` Storage bucket とRLS policyが作成されていることを確認します。
4. `.env.local` にSupabase URL、anon key、service role keyを設定します。
5. `/api/system/health` またはDashboard設定画面で接続状態を確認します。

Signup時に `profiles`, `companies`, `company_users` が作成され、`company_users` 経由のRLSで自社データのみアクセスできます。

## Stripe

ローカルで署名つきwebhookを確認する場合:

```bash
stripe listen --forward-to localhost:3000/api/payments/webhook
```

取得したWebhook secretを `STRIPE_WEBHOOK_SECRET` に設定してください。Checkout成功後は `payments.status=succeeded` と `diagnosis_runs.is_paid=true` が更新されます。

## DeepSeek

`DEEPSEEK_API_KEY` を設定すると、有料詳細レポートでAIコメント生成を実行できます。失敗時も数値レポートは表示され、`ai_comments.status=failed` として保存されます。

## テスト

```bash
npm run lint
npm run test
npm run build
npm run test:e2e
```

Supabase実接続テスト:

```bash
npm run test:supabase
```

`test:supabase` は `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` がない場合はskipします。

## 主要導線

- `/` LP
- `/sample` サンプル診断
- `/dashboard/upload` アップロード
- `/dashboard/uploads/[uploadId]/validation` バリデーション結果
- `/dashboard/diagnosis/[id]/free` 無料診断結果
- `/dashboard/reports/[id]` 有料詳細レポート
- `/dashboard/history` 診断履歴
- `/dashboard/settings` アカウント設定・本番接続ステータス

## 運用確認

- `/api/system/health` は秘密値を返さず、接続状態のみ返します。
- 本番接続モードでは未ログインDashboardアクセスは `/login` にリダイレクトされます。
- 未決済レポートAPIは `PAYMENT_REQUIRED` を返します。
- `.mvp-store.json` はfallback/E2E専用です。本番データの保存先には使いません。
