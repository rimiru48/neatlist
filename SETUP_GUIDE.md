# NeatList 完全自動運用セットアップガイド（Astro 7 + Cloudflare Pages × 海外Pinterest）

このリポジトリは、**サーバー代0円・保守ほぼゼロ**で海外Pinterest向けの英語チェックリストブログ（Genre A）を毎日自動投稿・RSS自動連携するための完全構成です。

---

## 全体フロー

1. GitHub Actions が毎日定時（13:00 UTC / 日本時間 22:00 / 米国東部 朝8〜9時）に起動
2. `data/keyword-queue.json` から **2ヶ月先取りの季節テーマ → 通年エバーグリーン** の順で1件を選定
3. `scripts/generate-post.mjs` が Gemini Interactions API（`gemini-4-hydrogen` / OpenAI切替可）で英語の構造化チェックリスト記事を生成
4. `scripts/render-pins.mjs` がヘッドレスChromeで **1000×1500（2:3縦長）の雑誌風ピン画像（v1 / v2）** を生成
5. GitHubへ自動コミット＆Push → **Cloudflare Pages が自動ビルド＆公開**
6. Pinterest公式の **RSS自動公開** がカテゴリ別RSSを読み取り、24時間以内に各ボードへ自動投稿

---

## Step 1: GitHubリポジトリ作成 & Push

GitHubで新規リポジトリ（例：`neatlist` / Public または Private）を作成し、このディレクトリをPushします。

```bash
cd /home/antigravity/neatlist
git remote add origin https://github.com/<your-username>/neatlist.git
git branch -M main
git push -u origin main
```

---

## Step 2: 独自 `.com` ドメイン取得 & Cloudflare Pages 連携

> **重要**：海外ブログ主力広告 **Journey by Mediavine** は **「ドメイン運用4ヶ月以上」** が必須条件です。1日でも早く独自 `.com` ドメインを接続してください。

1. Cloudflare Registrar（原価販売・年$10前後）等で英語向けの `.com` ドメインを取得
2. **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git** でリポジトリを選択
3. ビルド設定を以下のように入力：
   - **Framework preset**: `Astro`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. **Environment variables** に以下を追加（Astro 7 は Node `>=22.23.4` が必要）：
   - `NODE_VERSION` = `22.23.5`
   - `SITE_URL` = `https://あなたのドメイン.com`
   - `PUBLIC_CONTACT_EMAIL` = `hello@あなたのドメイン.com`
   - （後から設定可）`PUBLIC_GA4_ID`, `PUBLIC_ADSENSE_ID`, `PUBLIC_PINTEREST_VERIFY`, `PUBLIC_AMAZON_TAG`
5. デプロイ完了後、`Custom domains` タブで独自 `.com` ドメインを紐づけ
6. **`public/robots.txt`** の `Sitemap:` 行も `https://あなたのドメイン.com/sitemap-index.xml` に更新してPush

---

## Step 3: Pinterestビジネスアカウント & カテゴリ別RSS自動公開（審査不要・無料）

1. [Pinterest Business](https://business.pinterest.com/) で**無料ビジネスアカウント**を作成（英語設定・対象国US推奨）
2. **ドメイン認証（Claim website）**：
   - Pinterest設定 → Claimed accounts → Websites に `https://あなたのドメイン.com` を入力
   - HTMLメタタグ方式を選び、表示された `content="..."` の値を Cloudflare Pages の `PUBLIC_PINTEREST_VERIFY`（およびGitHub Variables）に設定して再デプロイ → Verifyをクリック
3. 以下の**4つの公開ボード**を作成：
   - `Cleaning Schedules & Home Reset Checklists`
   - `Meal Prep Checklists & Kitchen Routines`
   - `Packing Lists & Travel Checklists`
   - `Moving & Life Organization Checklists`
4. **Settings → Create Pins in bulk（または Import content）→ Auto-publish → Connect RSS feed** で、4つのカテゴリ別RSSを各ボードに1対1で接続：
   - `https://あなたのドメイン.com/rss/home-cleaning.xml` → Cleaningボード
   - `https://あなたのドメイン.com/rss/meal-prep.xml` → Meal Prepボード
   - `https://あなたのドメイン.com/rss/travel-packing.xml` → Travelボード
   - `https://あなたのドメイン.com/rss/life-organization.xml` → Organizationボード

> **仕組みのポイント**：各RSSフィードには `xmlns:media`・`<media:content width="1000" height="1500">`・実ファイルバイト数の `<enclosure length="...">` が自動で出力され、**1記事につきv1縦長ピン1枚だけ** が配信されるためスパム判定を防げます。

---

## Step 4: GitHub Secrets / Variables 設定（毎日完全自動生成ON）

GitHubリポジトリの **Settings → Secrets and variables → Actions** に登録します。

- **Secrets**（暗号化保存）：
  - `GEMINI_API_KEY`：Google AI Studioで発行したAPIキー（デフォルトモデル：`gemini-4-hydrogen`）
  - （OpenAIを使う場合のみ）`OPENAI_API_KEY`
- **Variables**（通常設定）：
  - `SITE_URL` = `https://あなたのドメイン.com`
  - `PUBLIC_CONTACT_EMAIL` = `hello@あなたのドメイン.com`
  - （任意）`LLM_PROVIDER` = `gemini`（または `openai`）
  - （任意）`GEMINI_MODEL` = `gemini-4-hydrogen`
  - （任意）`PUBLIC_GA4_ID`, `PUBLIC_ADSENSE_ID`, `PUBLIC_PINTEREST_VERIFY`, `PUBLIC_AMAZON_TAG`

設定後、**Actions → Daily Auto-Publish Checklist & Pins → Run workflow** で初回テスト実行できます。

> **初期のペース推奨**：開設1ヶ月目は毎日1記事（1ピン）で安全に育成し、記事が増えてきたら `count` や cron 頻度を調整してください。

---

## Step 5: 収益化ステップ（2026年11月最新基準）

1. **開設直後〜**：GA4（`PUBLIC_GA4_ID`）を設置してアクセス計測を開始（Journey申請時にGA4連携が必要）
2. **20〜30記事到達後**：
   - **Google AdSense** に申請 → 承認後に `PUBLIC_ADSENSE_ID` を設定
   - **Amazon Associates（米国版 Amazon.com）** に登録 → トラッキングIDを `PUBLIC_AMAZON_TAG` に設定すると、記事内「Recommended Supplies」の全ボタンが自動でアフィリエイトリンク化
3. **4ヶ月目以降 & 月間5,000セッション達成後**：
   - **Journey by Mediavine** に申請（対象国：米・英・加・豪・独・仏・蘭から月5,000セッション以上 ＋ ドメイン4ヶ月以上）
   - 年間広告収益 $5,000 以上で本家 Mediavine へステップアップ

---

## Step 6: （任意・拡張）別デザインピン（v2）の追加展開

RSSで投稿した `-v1.png` とは別デザインの **`-v2.png`（スケジュール表型）** が全記事に自動生成されています。

### 方法A：Bulk CSVアップロード（審査不要・最大200件）
```bash
SITE_URL=https://あなたのドメイン.com npm run export:csv
```
生成された `generated/pinterest-bulk.csv` を Pinterest の「Create Pins in bulk → Upload CSV」にアップロードします。同じURLの重複エラーが起きないよう1行1URL・日付分散済みです。

### 方法B：Pinterest API v5 自動投稿（第2段階）
> **注意（Trial Accessの罠）**：新規作成したPinterest開発者アプリは最初 **Trial Access（サンドボックス）** のため、APIが成功しても**自分以外には一切見えません**。一般公開するには、OAuth連携＋API動作の**画面録画動画**を添えて **Standard Access 審査** に通す必要があります。

審査通過後、環境変数（`PINTEREST_ACCESS_TOKEN`, `PINTEREST_REFRESH_TOKEN`, `PINTEREST_APP_ID`, `PINTEREST_APP_SECRET`, および `PINTEREST_BOARD_*`）を設定し、以下を実行します：

```bash
npm run publish:pinterest -- --dry-run   # 事前確認
npm run publish:pinterest                # v2ピンを本番投稿
```

---

## よく使うコマンド一覧

| コマンド | 内容 |
| :--- | :--- |
| `npm run dev` | ローカル開発サーバー起動 |
| `npm run render:pins` | 未生成の1000×1500ピンPNGをレンダリング（`-- --force` で全再生成） |
| `npm run generate:post -- --dry-run` | 次に生成される季節優先トピックを確認 |
| `npm run build` | Astro静的サイト + RSS 2.0 XML + Sitemapをビルド |
| `npm run verify` | 全PNG寸法・RSS XML仕様・全HTML・CSV重複ゼロを一括検証 |
| `npm run export:csv` | v2ピン用のPinterest Bulk CSVを出力 |
